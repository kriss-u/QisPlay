// Hosts the Pyodide (CPython -> WebAssembly) runtime off the UI thread.
// The worker only executes project files sent from the editor: there is no
// REPL and stdin is disabled, so the terminal is output-only. Pages opened with
// pywebview's API (webview.py) show in a dialog and call back in here.
import type { PyodideInterface } from "pyodide";
import type { PyProxy } from "pyodide/ffi";
import type {
  Completion,
  FromWorker,
  ProjectFiles,
  Target,
  ToWorker,
} from "./protocol";
import bootstrap from "./bootstrap.py?raw";
import webviewShim from "./webview.py?raw";

// The app is type-checked against the DOM lib, so describe the worker scope locally.
const ctx = self as unknown as {
  postMessage(msg: FromWorker): void;
  onmessage: ((event: MessageEvent<ToWorker>) => void) | null;
  location: Location;
};

const BASE = import.meta.env.BASE_URL;
const PYODIDE_URL = `${BASE}pyodide/`;
// Must match the installed `pyodide` npm version so the wheel ABI lines up.
const PACKAGE_CDN = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";

// Shipped in the Pyodide distribution. libopenblas is the BLAS/LAPACK that the
// qiskit-aer wheel is dynamically linked against.
// jedi powers editor autocompletion.
const PYODIDE_PACKAGES = [
  "micropip",
  "numpy",
  "scipy",
  "matplotlib",
  "libopenblas",
  "jedi",
];
// Qiskit and Aer have no PyPI wasm wheels, so they are cross-compiled into public/wheels.
// Everything else the core needs from PyPI (rustworkx, dill, stevedore, pylatexenc and
// typing-extensions 4.16, which pydantic needs and micropip can't upgrade to once Pyodide's
// 4.15 is loaded) is committed there too, so startup makes no request to PyPI.
const LOCAL_PACKAGES = ["qiskit", "qiskit_aer"];

// What the Packages panel lists as included. Their dependencies stay out of it.
const REPORTED = ["numpy", "scipy", "matplotlib", ...LOCAL_PACKAGES];

/**
 * Optional packages: the user adds them in the Packages panel (the UI side is
 * src/python/optionalPackages.ts) and the ones still added install in the
 * background on each start. A run that uses one that isn't in gets a hint.
 * `uses` spots a package in project code.
 *
 * `pyodide`: ships with the runtime. `needs`: runtime packages to load first,
 * quietly; list any that its PyPI install would otherwise pull from Pyodide.
 * `nodeps`: install from PyPI without its declared dependencies. `pypi`:
 * requirements to install from PyPI (with their dependencies) alongside it.
 * `pin`: the requirement to install it by, when it must be one version.
 * `constraints`: version limits for its dependencies (micropip's constraints).
 */
type Optional = {
  name: string;
  uses: RegExp;
  pyodide?: boolean;
  needs?: string[];
  nodeps?: boolean;
  pypi?: string[];
  pin?: string;
  constraints?: string[];
};
const OPTIONAL: Optional[] = [
  { name: "sympy", uses: /\bsympy\b/, pyodide: true },
  { name: "qiskit-algorithms", uses: /\bqiskit_algorithms\b/ }, // VQE, QAOA, Grover, optimizers
  // Only qasm3.load/loads need it; qasm3.dumps and loads_experimental are built in.
  {
    name: "qiskit-qasm3-import",
    uses: /\bqasm3\.loads?\b|\bqiskit_qasm3_import\b/,
  },
  { name: "pandas", uses: /\bpandas\b/, pyodide: true },
  // Fake backends and local-mode primitives work offline. IBM's cloud APIs
  // send no CORS headers, so QiskitRuntimeService can't reach them from here.
  {
    name: "qiskit-ibm-runtime",
    uses: /\bqiskit_ibm_runtime\b/,
    needs: ["requests", "cryptography", "orjson", "annotated-types"],
    // ibm-cloud-sdk-core 3.28.1+ needs python-dateutil 3, but matplotlib has
    // already loaded Pyodide's 2.9, which micropip can't replace. Its users
    // here (ibm-platform-services 0.77.2+) are held back until Pyodide ships 3.
    constraints: ["ibm-cloud-sdk-core<3.28.1", "ibm-platform-services<0.77.2"],
  },
  // qisdebug.start() / end() record a run and print its findings; with
  // view="gui" its window opens in a dialog (pygments colours its source pane).
  // It would analyse and show runs in child processes, so _patch_qisdebug in
  // bootstrap.py does both here. That patches its internals, hence the pin.
  // The terminal view (textual) can't run here. pydantic comes from PyPI:
  // qiskit-ibm-runtime rejects Pyodide's 2.12.
  {
    name: "qisdebug",
    uses: /\bqisdebug\b/,
    needs: ["rich", "pygments", "annotated-types"],
    nodeps: true,
    pypi: ["pydantic>=2.13"],
    pin: "qisdebug==1.4.0",
  },
  // The formatter, not something project code imports.
  { name: "black", uses: /(?!)/ },
  // ic() prints the expression and its value; it reads the script's source via
  // executing, which works because runs are compiled from real files.
  { name: "icecream", uses: /\bicecream\b/, needs: ["pygments"] },
];
const installed = new Set<string>();
const tools = new Map<string, "installing" | "installed" | "failed">();
let background: Promise<void> = Promise.resolve();

let py: PyodideInterface | undefined;
let runner: PyProxy | undefined;
let webview: PyProxy | undefined; // the pywebview stand-in (webview.py)
let interrupt: Uint8Array | undefined;
// Output produced right now belongs to a script run or to console input.
let target: Target = "run";

const post = (msg: FromWorker) => ctx.postMessage(msg);
const status = (text: string) => post({ type: "status", text });

// Installs print progress ("Loading click", "six already loaded") to stdout, which is
// the user's output. Runs are synchronous, so whatever is written while an install
// is under way and no run is executing belongs to the installer, not the user.
let installing = 0;
let executing = false;

function streamTo(type: "stdout" | "stderr") {
  const decoder = new TextDecoder();
  return {
    write(buf: Uint8Array) {
      if (installing > 0 && !executing) return buf.length;
      post({ type, text: decoder.decode(buf, { stream: true }), target });
      return buf.length;
    },
  };
}

/** The wheels to install, from wheels/manifest.json. Throws when it can't be read or lists none. */
async function localWheels(): Promise<string[]> {
  const res = await fetch(`${BASE}wheels/manifest.json`, { cache: "no-cache" });
  if (!res.ok) throw new Error(`wheels/manifest.json (HTTP ${res.status})`);
  const { wheels } = (await res.json()) as { wheels?: string[] };
  if (!wheels?.length) throw new Error("wheels/manifest.json lists no wheels");
  return wheels.map((w) =>
    new URL(`${BASE}wheels/${w}`, ctx.location.href).href
  );
}

/** Fails with the file's name when a wheel can't be fetched: micropip alone reports a bad zip. */
async function checkWheels(urls: string[]) {
  await Promise.all(
    urls.map(async (url) => {
      try {
        const res = await fetch(url, { method: "HEAD" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      } catch (err) {
        const why = err instanceof Error ? err.message : String(err);
        throw new Error(`${url.split("/").pop()} (${why})`);
      }
    }),
  );
}

const RETRY_WAITS_MS = [1000, 3000];

/**
 * Runs a download step, trying again after a short wait when it fails (a flaky
 * network). A final failure says what was being loaded and why it failed, and
 * reaches the user through the usual "Failed to start Python" path.
 */
async function withRetry<T>(
  what: string,
  step: (retry: boolean) => Promise<T>,
): Promise<T> {
  for (let attempt = 0;; attempt++) {
    try {
      return await step(attempt > 0);
    } catch (err) {
      if (attempt >= RETRY_WAITS_MS.length) {
        const cause = (err instanceof Error ? err.message : String(err)).trim()
          .split("\n").pop();
        throw new Error(
          `Couldn't load ${what}: ${cause}. Check your connection and reload.`,
        );
      }
      status("A download failed. Trying again…");
      await new Promise((resolve) =>
        setTimeout(resolve, RETRY_WAITS_MS[attempt])
      );
    }
  }
}

async function init(buffer?: SharedArrayBuffer) {
  status("Starting Python…");
  const { loadPyodide } = (await import(
    /* @vite-ignore */ `${PYODIDE_URL}pyodide.mjs`
  )) as typeof import("pyodide");
  py = await loadPyodide({
    indexURL: PYODIDE_URL,
    packageBaseUrl: PACKAGE_CDN,
  });

  // Package installers print progress; keep it out of the user's output.
  py.setStdout({ batched: () => {} });
  py.setStderr({ batched: () => {} });
  py.setStdin({ error: true });
  if (buffer) {
    interrupt = new Uint8Array(buffer);
    py.setInterruptBuffer(interrupt);
  }

  status("Loading scientific packages…");
  await withRetry(
    "Python's scientific packages",
    () => py!.loadPackage(PYODIDE_PACKAGES, { messageCallback: () => {} }),
  );

  const micropip = py.pyimport("micropip");
  status("Loading Qiskit…");
  // A retry reinstalls, because a failed attempt may have installed some of the wheels.
  await withRetry("Qiskit and its packages", async (retry) => {
    const wheels = await localWheels();
    await checkWheels(wheels);
    await micropip.install.callKwargs(wheels, { reinstall: retry });
  });
  micropip.destroy();

  py.setStdout(streamTo("stdout"));
  py.setStderr(streamTo("stderr"));

  status("Almost ready…");
  py.FS.mkdirTree("/opt/qisplay");
  py.FS.writeFile("/opt/qisplay/_runner.py", bootstrap);
  py.FS.writeFile("/opt/qisplay/webview.py", webviewShim);
  py.runPython(`
import sys
sys.path.insert(0, "/opt/qisplay")
import _runner
`);
  runner = py.globals.get("_runner") as PyProxy;
  runner._set_figure_sink((png: string) =>
    post({ type: "figure", png, target })
  );
  webview = py.pyimport("webview") as PyProxy;
  webview._set_sink(
    (
      window: number,
      title: string,
      html: string,
      width: number,
      height: number,
      methods: PyProxy,
    ) => {
      post({
        type: "window-open",
        window,
        title: String(title),
        html,
        width,
        height,
        methods: methods.toJs() as string[],
      });
      methods.destroy();
    },
  );

  const all = versions(REPORTED);
  const packages: Record<string, string> = {
    python: py.runPython("import sys; sys.version.split()[0]"),
  };
  const missing: string[] = [];
  for (const [name, v] of Object.entries(all)) {
    if (v) packages[name] = v;
    else missing.push(name);
  }
  post({ type: "ready", packages, missing });
}

/** Installed versions by distribution name (null if missing). */
function versions(names: string[]): Record<string, string | null> {
  const result = py!.runPython(`
from importlib.metadata import version, PackageNotFoundError
def _v(n):
    try:
        return version(n)
    except PackageNotFoundError:
        return None
{n: _v(n) for n in ${JSON.stringify(names)}}
`);
  const all = result.toJs({ dict_converter: Object.fromEntries }) as Record<
    string,
    string | null
  >;
  result.destroy();
  return all;
}

/**
 * Installs quietly and reports the new versions. Pyodide's loader prints
 * progress to stdout (even with micropip's verbose=False), which would land in
 * the user's output, so its packages go through loadPackage with messages off.
 */
async function install(names: string[]) {
  const spec = (n: string) => OPTIONAL.find((p) => p.name === n);
  const fromPyodide = names.filter((n) => spec(n)?.pyodide);
  const fromPypi = names.filter((n) => !fromPyodide.includes(n));
  const req = (n: string) => spec(n)?.pin ?? n;
  const withDeps = [
    ...fromPypi.filter((n) => !spec(n)?.nodeps).map(req),
    ...names.flatMap((n) => spec(n)?.pypi ?? []),
  ];
  const noDeps = fromPypi.filter((n) => spec(n)?.nodeps).map(req);
  const constraints = names.flatMap((n) => spec(n)?.constraints ?? []);
  const runtime = [
    ...fromPyodide,
    ...names.flatMap((n) => spec(n)?.needs ?? []),
  ];
  const quiet = { messageCallback: () => {}, errorCallback: () => {} };
  installing++;
  try {
    if (runtime.length) await py!.loadPackage(runtime, quiet);
    if (fromPypi.length) {
      const micropip = py!.pyimport("micropip");
      try {
        if (withDeps.length) {
          await micropip.install.callKwargs(withDeps, {
            verbose: false,
            constraints,
          });
        }
        if (noDeps.length) {
          await micropip.install.callKwargs(noDeps, {
            deps: false,
            verbose: false,
          });
        }
      } finally {
        micropip.destroy();
      }
    }
  } finally {
    installing--;
  }
  const found = versions(names);
  const failed = names.filter((n) => !found[n]);
  if (failed.length) throw new Error(`not available: ${failed.join(", ")}`);
  names.forEach((n) => installed.add(n));
  if (names.includes("qiskit-ibm-runtime")) runner?._patch_ibm_runtime();
  if (names.includes("qisdebug")) runner?._patch_qisdebug();
  runner?._invalidate_index(); // so auto-import offers their names
  post({ type: "installed", packages: found as Record<string, string> });
}

/** Adds an optional package, after any install already running, and reports its state. */
function installTool(tool: string) {
  const state = tools.get(tool);
  if (
    !OPTIONAL.some((p) => p.name === tool) || state === "installed" ||
    state === "installing"
  ) return background;
  tools.set(tool, "installing");
  post({ type: "tool", tool, state: "installing" });
  background = background.then(async () => {
    try {
      await install([tool]);
      tools.set(tool, "installed");
      post({
        type: "tool",
        tool,
        state: "installed",
        version: versions([tool])[tool] ?? undefined,
      });
    } catch (err) {
      tools.set(tool, "failed");
      post({
        type: "tool",
        tool,
        state: "failed",
        error: String(err).trim().split("\n").pop(),
      });
    }
  });
  return background;
}

/** Formats `code` with Black, waiting for it if it is still installing. */
async function format(id: number, code: string, lineLength: number) {
  await background;
  let reply = { ok: false, code: "", error: "Black isn't installed" };
  if (runner && tools.get("black") === "installed") {
    try {
      const result = runner._format(code, lineLength);
      const [ok, text] = result.toJs() as [boolean, string];
      result.destroy();
      reply = ok
        ? { ok, code: text, error: "" }
        : { ok, code: "", error: text };
    } catch (err) {
      reply.error = `Can't format: ${String(err).trim().split("\n").pop()}`;
    }
  }
  post({ type: "formatted", id, ...reply });
}

/** Before running code that imports an optional package: wait if it's installing, else say how to add it. */
async function hintMissing(sources: string[], kind: Target) {
  const code = sources.join("\n");
  const used = OPTIONAL.filter((p) => p.uses.test(code)).map((p) => p.name);
  if (used.some((n) => tools.get(n) === "installing")) await background;
  const missing = used.filter((n) => !installed.has(n));
  if (missing.length) {
    post({
      type: "info",
      text: `[${missing.join(", ")} isn't added yet: add it in Packages]\n`,
      target: kind,
    });
  }
}

/** Project .py sources, scanned for on-demand imports. */
const pythonSources = (files: ProjectFiles) =>
  Object.entries(files.files)
    .filter(([path, content]) =>
      path.endsWith(".py") && typeof content === "string"
    )
    .map(([, content]) => content as string);

/** Runs a script or console input; both report the files they changed. */
function execute(
  id: number,
  kind: Target,
  call: (files: unknown, dirs: unknown) => PyProxy,
  files: ProjectFiles,
  columns: number,
) {
  if (!py || !runner) return;
  if (interrupt) interrupt[0] = 0;
  // shutil.get_terminal_size() reads COLUMNS; Qiskit's text drawer folds to it.
  const os = py.pyimport("os");
  const environ = os.environ;
  environ.set("COLUMNS", String(columns));
  environ.destroy();
  os.destroy();
  target = kind;
  const started = performance.now();
  let ok = false;
  let changed: Record<string, string | Uint8Array> = {};
  const pyFiles = py.toPy(files.files);
  const pyDirs = py.toPy(files.dirs);
  executing = true;
  try {
    const result = call(pyFiles, pyDirs);
    const [okValue, changedProxy] = result.toJs({ depth: 1 });
    ok = okValue;
    changed = changedProxy.toJs({ dict_converter: Object.fromEntries });
    changedProxy.destroy();
    result.destroy();
  } catch (err) {
    post({ type: "stderr", text: `${String(err)}\n`, target });
  } finally {
    executing = false;
    pyFiles.destroy();
    pyDirs.destroy();
  }
  post({
    type: "done",
    id,
    ok,
    ms: performance.now() - started,
    changed,
    target: kind,
  });
}

function complete(
  id: number,
  code: string,
  line: number,
  column: number,
  entry: string,
) {
  let items: Completion[] = [];
  if (runner) {
    try {
      const result = runner._complete(code, line, column, entry);
      items = result.toJs({ dict_converter: Object.fromEntries });
      result.destroy();
    } catch {
      items = [];
    }
  }
  post({ type: "completions", id, items });
}

ctx.onmessage = async (event: MessageEvent<ToWorker>) => {
  const msg = event.data;
  if (msg.type === "init") {
    try {
      await init(msg.interruptBuffer);
    } catch (err) {
      post({ type: "fatal", error: String(err) });
    }
  } else if (msg.type === "run") {
    await hintMissing(pythonSources(msg.files), "run");
    execute(
      msg.id,
      "run",
      (f, d) => runner!._run(msg.entry, f, d),
      msg.files,
      msg.columns,
    );
  } else if (msg.type === "console") {
    await hintMissing([msg.source, ...pythonSources(msg.files)], "console");
    execute(
      msg.id,
      "console",
      (f, d) => runner!._console(msg.source, f, d),
      msg.files,
      msg.columns,
    );
  } else if (msg.type === "sync") {
    // Keep the project on disk current so autocomplete sees other files' latest code.
    if (py && runner) {
      const f = py.toPy(msg.files.files);
      const d = py.toPy(msg.files.dirs);
      try {
        runner._sync_project(f, d);
      } catch {
        // Best effort; the next run syncs again.
      } finally {
        f.destroy();
        d.destroy();
      }
    }
  } else if (msg.type === "install-tool") {
    void installTool(msg.tool);
  } else if (msg.type === "format") {
    await format(msg.id, msg.code, msg.lineLength);
  } else if (msg.type === "console-reset") {
    runner?._console_reset();
  } else if (msg.type === "is-complete") {
    const status = runner
      ? (runner._is_complete(msg.source) as
        | "complete"
        | "incomplete"
        | "invalid")
      : "complete";
    post({ type: "is-complete", id: msg.id, status });
  } else if (msg.type === "complete") {
    complete(msg.id, msg.code, msg.line, msg.column, msg.entry);
  } else if (msg.type === "window-call") {
    let reply: string;
    try {
      reply = webview!._call(msg.window, msg.method, msg.args) as string;
    } catch (err) {
      reply = JSON.stringify({ error: String(err) });
    }
    post({ type: "window-result", id: msg.id, reply });
  } else if (msg.type === "window-close") {
    webview?._close(msg.window);
  }
};
