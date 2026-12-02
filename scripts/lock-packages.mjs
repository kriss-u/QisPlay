// Writes public/wheels/optional-lock.json: for each optional package that installs
// from PyPI, the exact wheels the worker installs and the Pyodide packages they
// need. With it, adding a package downloads known wheels instead of resolving
// against PyPI's index, which is slower and lets a new upstream release break
// the install.
//
// It installs each package in Pyodide under Node the way the worker does, on top
// of the same startup packages. First it installs all of them together, so they
// agree on shared dependencies, then each one alone, pinned to those versions,
// to find what that package needs by itself.
//
// Run it after changing an optional package or bumping Pyodide: npm run lock:packages
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadPyodide } from "pyodide";
import { OPTIONAL, PYODIDE_PACKAGES } from "../src/python/packageSpecs.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const version = JSON.parse(readFileSync(join(root, "node_modules/pyodide/package.json"), "utf8")).version;
const cache = join(tmpdir(), `qisplay-pyodide-${version}`);
mkdirSync(cache, { recursive: true });
const wheelsDir = join(root, "public/wheels");
const localWheels = JSON.parse(readFileSync(join(wheelsDir, "manifest.json"), "utf8")).wheels;

/** A Pyodide with what the worker has at "ready". */
async function startup() {
  const py = await loadPyodide({
    packageBaseUrl: `https://cdn.jsdelivr.net/pyodide/v${version}/full/`,
    packageCacheDir: cache,
    stdout: () => {},
    stderr: () => {},
  });
  await py.loadPackage(PYODIDE_PACKAGES, { messageCallback: () => {} });
  py.FS.mkdirTree("/tmp/wheels");
  for (const w of localWheels) py.FS.writeFile(`/tmp/wheels/${w}`, readFileSync(join(wheelsDir, w)));
  const micropip = py.pyimport("micropip");
  await micropip.install(localWheels.map((w) => `emfs:/tmp/wheels/${w}`));
  micropip.destroy();
  return py;
}

/**
 * Installed distributions: name -> { version, source, url }. `source` is "pypi" for
 * micropip's installs (`url` is the wheel) and "pyodide" for Pyodide's packages.
 * (micropip.freeze() won't do: it lists Pyodide's whole index, installed or not.)
 */
function installed(py) {
  return JSON.parse(
    py.runPython(`
import json
from importlib.metadata import distributions
json.dumps({
    d.metadata["Name"].lower().replace("_", "-"): {
        "version": d.version,
        "source": (d.read_text("PYODIDE_SOURCE") or "").strip(),
        "url": (d.read_text("PYODIDE_URL") or "").strip(),
    }
    for d in distributions()
})
`),
  );
}

/** Installs `names` as the worker's install() does without a lock, plus `pins` as constraints. */
async function install(py, names, pins = []) {
  const spec = (n) => OPTIONAL.find((p) => p.name === n);
  const req = (n) => spec(n)?.pin ?? n;
  await py.loadPackage(names.flatMap((n) => spec(n)?.needs ?? []), { messageCallback: () => {} });
  const micropip = py.pyimport("micropip");
  try {
    const withDeps = [...names.filter((n) => !spec(n)?.nodeps).map(req), ...names.flatMap((n) => spec(n)?.pypi ?? [])];
    const noDeps = names.filter((n) => spec(n)?.nodeps).map(req);
    const constraints = [...names.flatMap((n) => spec(n)?.constraints ?? []), ...pins];
    if (withDeps.length) await micropip.install.callKwargs(withDeps, { constraints });
    if (noDeps.length) await micropip.install.callKwargs(noDeps, { deps: false });
  } finally {
    micropip.destroy();
  }
}

const fromPypi = OPTIONAL.filter((p) => !p.pyodide).map((p) => p.name);

console.log(`Resolving ${fromPypi.join(", ")} together…`);
const all = await startup();
const before = installed(all);
await install(all, fromPypi);
const pins = Object.entries(installed(all))
  .filter(([name, e]) => e.source === "pypi" && before[name]?.version !== e.version)
  .map(([name, e]) => `${name}==${e.version}`);

const packages = {};
for (const name of fromPypi) {
  process.stdout.write(`Locking ${name}… `);
  const py = await startup();
  const had = installed(py);
  await install(py, [name], pins);
  const added = Object.entries(installed(py)).filter(([dist, e]) => had[dist]?.version !== e.version);
  // PyPI wheels are recorded by URL; Pyodide's own packages by name.
  const pypi = added
    .filter(([, e]) => e.source === "pypi")
    .map(([dist, e]) => ({ name: dist, version: e.version, url: e.url }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const pyodide = added.filter(([, e]) => e.source === "pyodide").map(([dist]) => dist).sort();
  const unknown = added.filter(([, e]) => e.source !== "pypi" && e.source !== "pyodide");
  if (unknown.length || pypi.some((w) => !w.url)) throw new Error(`can't tell where ${name}'s packages came from`);
  packages[name] = { pypi, pyodide };
  console.log(`${pypi.length} wheels, ${pyodide.length} Pyodide packages`);
}

const out = join(wheelsDir, "optional-lock.json");
writeFileSync(out, `${JSON.stringify({ pyodide: version, packages }, null, 2)}\n`);
console.log(`Wrote ${out}`);
