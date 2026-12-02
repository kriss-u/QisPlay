# python

## Overview

The in-browser Python runtime. A Web Worker boots the interpreter, installs
packages, and runs code; the UI talks to it through a typed message protocol
wrapped by the `usePython` hook. Python-side sources run inside the worker.

## Interface

- `protocol.ts`: `ProjectFiles`, `Completion`, `Target`, `ToWorker`,
  `FromWorker` message unions (run, console, sync, install-tool, format,
  complete, is-complete, window-call/close, window-open, ...).
- `usePython.ts`: `usePython(sink, extras)` hook; `RuntimeState`, `OutputSink`,
  `RunResult`, `PyWindow`, `ToolStatus`, `FormatResult`, `Python`.
- `pyodide.worker.ts`: worker entry; boots the runtime, installs packages
  (Pyodide's from the CDN, then every wheel in `public/wheels/manifest.json` in
  one micropip call, with no PyPI request; PyPI is used only when someone adds
  an optional package), retries the two download steps (scientific packages,
  then the wheels) twice, waiting 1 s then 3 s; a final failure posts `fatal`
  with "Couldn't load <what>: <cause>", and a wheel that can't be fetched is
  named with its HTTP status (`localWheels()` throws on an unreadable or empty
  manifest instead of starting Python without Qiskit); writes `bootstrap.py` to
  `/opt/qisplay/_runner.py` and `figures.py` to `/opt/qisplay/_figures.py`,
  dispatches messages. After "ready", `warmUp()` imports matplotlib and Qiskit one
  module per task (`_warm_up`), after any package install.
- `bootstrap.py`: runner (`_run`, `_console`, `_complete`, `_format`,
  `_is_complete`, project sync, changed-file detection, figure capture,
  traceback cleanup, `QiskitRuntimeService` patch).
- `figures.py`: matplotlib backend (`MPLBACKEND=module://_figures`): draws with Agg,
  and `show()` sends the figures. The runner doesn't import matplotlib itself.
- `webview.py`: pywebview stand-in (`create_window`, `start`, `_call`,
  `_close`).
- `packageSpecs.ts`: `PYODIDE_PACKAGES`, `OPTIONAL` (how each optional package
  installs), and the `Locked` / `OptionalLock` types of
  `public/wheels/optional-lock.json`. Also read by `scripts/`, so it has no imports.
- `optionalPackages.ts`: `OptionalPackage`, `OPTIONAL_PACKAGES`, `BLACK`.
- `environment.ts`: `ENVIRONMENT_FILES`, `EnvironmentFile`, `requirementsTxt()`,
  `environmentYaml()`.

## Invariants

- `ToWorker`/`FromWorker` in `protocol.ts` are the single contract; update both
  ends together.
- Folders are sent as a separate `dirs` list because JS `null` becomes `JsNull`
  in Python.
- `_run` uses a fresh namespace; `_console` a persistent one. Output messages
  carry a `target`.
- Pyodide version is pinned together in `package.json`, `PACKAGE_CDN` in the
  worker, and `build-wasm/build.sh`.
- Pyodide packages that micropip would pull in go in `needs` so the loader does
  not print into user output; pydantic comes from PyPI, and needs
  `typing-extensions` 4.16, which is why that wheel is committed (micropip can't
  upgrade Pyodide's 4.15 once it is loaded).
- No threads or processes are available; code needing them is patched or
  synchronous.
- User-facing strings sent to the UI must say "Python", never
  WebAssembly/wasm/Pyodide (code comments may).

## Side Effects

- Spawns a Web Worker; uses SharedArrayBuffer (requires COOP/COEP) for
  interrupts.
- Network: jsDelivr and PyPI package downloads.
- Writes project files to the worker's virtual FS (`/home/user/project`) on each
  run/sync.

## Verification

- Run: `npx tsc -b` (typecheck) and `npm run lint` (oxlint, ~6 known benign
  warnings). There is no unit test suite; verify behaviour in headless Chromium
  per the repo AGENTS.md.
