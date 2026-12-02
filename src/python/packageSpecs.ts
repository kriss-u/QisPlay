// What the worker installs, shared with scripts/lock-packages.mjs (which Node
// runs with its TypeScript type stripping, so keep this file free of imports and
// of syntax that needs compiling, such as enums).

// Shipped in the Pyodide distribution. libopenblas is the BLAS/LAPACK that the
// qiskit-aer wheel is dynamically linked against.
// jedi powers editor autocompletion.
export const PYODIDE_PACKAGES = [
  "micropip",
  "numpy",
  "scipy",
  "matplotlib",
  "libopenblas",
  "jedi",
];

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
export type Optional = {
  name: string;
  uses: RegExp;
  pyodide?: boolean;
  needs?: string[];
  nodeps?: boolean;
  pypi?: string[];
  pin?: string;
  constraints?: string[];
};
export const OPTIONAL: Optional[] = [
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

/**
 * What public/wheels/optional-lock.json records for an optional package that
 * installs from PyPI (scripts/lock-packages.mjs writes it): the exact wheels to
 * install without dependency resolution, and the Pyodide packages they need.
 */
export type Locked = {
  /** Distributions from PyPI: name, version and wheel URL. */
  pypi: { name: string; version: string; url: string }[];
  /** Pyodide packages its install loads. */
  pyodide: string[];
};

/** The lock file's shape. `pyodide` is the version it was made for. */
export type OptionalLock = { pyodide: string; packages: Record<string, Locked> };
