# scripts

## Overview
Build-time Node scripts that stage third-party assets from `node_modules` into `public/`, so they are served from QisPlay's own origin. They are wired into npm lifecycle hooks and are never imported by app code. `og-image.svg` in this folder is a static design asset, not code.

## Interface
- `copy-pyodide.mjs`: copies the Pyodide runtime (`pyodide.mjs`, `pyodide.asm.mjs`, `pyodide.asm.wasm`, `python_stdlib.zip`, `pyodide-lock.json`) from `node_modules/pyodide` to `public/pyodide/`. Prints the number of files copied.
- `copy-file-icons.mjs`: copies every `.svg` and the `LICENSE` from `node_modules/material-icon-theme` to `public/file-icons/`, and writes `public/file-icons/map.json`. The map holds `file`, `folder` and `folderOpen` defaults plus lowercase lookup tables (`extensions`, `fileNames`, `folders`, `foldersOpen`, and a `light` variant of the same four) that resolve to icon file names without `.svg`.
- `check-wheels.mjs`: fails with exit code 1 when a wheel in `public/wheels/manifest.json` is missing or doesn't match its `sha256` there, or when `public/wheels/requirements.txt` doesn't list exactly the wheels' names and versions, or when `public/wheels/optional-lock.json` is missing, misses an optional PyPI package, was made for another Pyodide or disagrees with a `pin`, or when the three places that pin the Pyodide version disagree (`node_modules/pyodide`, `PACKAGE_CDN` in `src/python/pyodide.worker.ts`, `PYODIDE_VERSION` in `build-wasm/build.sh`). It writes nothing.
- `lock-packages.mjs` (`npm run lock:packages`, run by hand): installs each optional PyPI package (`OPTIONAL` in `src/python/packageSpecs.ts`) in Pyodide under Node, on top of the startup packages, and writes `public/wheels/optional-lock.json`: per package, the exact PyPI wheel URLs and the Pyodide packages it loads. It resolves them all together first, then each alone pinned to those versions, so shared dependencies agree. Needs network (jsDelivr, PyPI); caches Pyodide packages in the system temp folder.
- `og-image.svg`: Open Graph social preview image (not executed).
- The two copy scripts run from `package.json` as `postinstall`, `predev` and `prebuild`; `check-wheels.mjs` runs after them in `predev` and `prebuild`: `node scripts/copy-pyodide.mjs && node scripts/copy-file-icons.mjs && node scripts/check-wheels.mjs`.

## Invariants
- Paths resolve from the script location (`scripts/..`), so they work from any working directory.
- Output goes only to `public/pyodide/` and `public/file-icons/`. These are generated and must not be edited or committed by hand.
- Scripts are idempotent: they overwrite existing files and create destination directories as needed.
- Pyodide's version comes from `node_modules/pyodide`. It must stay in step with `package.json`, `PACKAGE_CDN` in `src/python/pyodide.worker.ts` and `build-wasm/build.sh`.
- Only the listed runtime files are copied. Pyodide's packages are fetched at runtime from jsDelivr, not staged here.
- The scripts are plain ESM (`.mjs`). `check-wheels.mjs` and `lock-packages.mjs` import `src/python/packageSpecs.ts` through Node's TypeScript type stripping (Node 23.6+), and `lock-packages.mjs` also imports `pyodide`; the rest use only Node built-ins. All and need `npm install` to have populated `node_modules`.

## Side Effects
- Reads from `node_modules/pyodide` and `node_modules/material-icon-theme`.
- Writes and overwrites files under `public/pyodide/` and `public/file-icons/` (thousands of small SVGs for the icons).
- Logs one summary line to stdout. A missing package throws and fails the npm hook, and with it `npm install`, `npm run dev` or `npm run build`.
- No network access.

## Verification
- Typecheck: `npx tsc -b`
- Lint: `npm run lint`
- Neither command covers these `.mjs` scripts. To exercise them, run `npm run predev` and check that `public/pyodide/` and `public/file-icons/map.json` exist.
