# build-wasm

## Overview
Cross-compiles `qiskit` (Rust / PyO3) and `qiskit-aer` (C++ / pybind11 / CMake) to
WebAssembly wheels for Pyodide 314.0.7 (CPython 3.14), then installs them into
`../public/wheels/` and rewrites that folder's `manifest.json`. The app worker loads
those wheels at runtime. Cloudflare Pages cannot build them, so the resulting wheels
are committed.

Workflow: `build.sh` downloads the upstream sdists from PyPI, extracts them into
`src/`, applies the matching file from `patches/`, and runs `pyodide build`.

Gitignored work directories (not documented here): `dist/`, `sdists/`, `src/`,
`deps/`, `.venv/`, and `*.log`.

## Interface
- `build.sh`: the only source file. Run as `npm run build:wasm` (from the repo root)
  or directly. It is re-runnable and `cd`s to its own folder. Pinned variables at the
  top: `PYODIDE_VERSION=314.0.7`, `QISKIT_VERSION=2.5.2`, `AER_VERSION=0.17.2`,
  `OPENBLAS_ZIP` / `OPENBLAS_SHA256`. Host requirements: Python 3.14, rustup, cmake,
  git, curl.
  - Helper functions: `sdist name version` (download and cache an sdist) and
    `fresh_src sdist dir patch` (wipe `src/<dir>`, extract, apply the patch).
  - Stages: toolchain setup (`.venv`, `pyodide-build`, xbuildenv, emscripten, Rust
    toolchain with the `wasm32-unknown-emscripten` target), qiskit build, qiskit-aer
    build (OpenBLAS, nlohmann/json 3.1.1 and spdlog 1.9.2 staged under `deps/`), then
    install into `../public/wheels/`.
- `patches/` (data only, no source files; the source of truth for every upstream
  change):
  - `patches/qiskit-2.5.2-emscripten.patch`: touches `Cargo.lock`, `Cargo.toml`,
    `crates/circuit/Cargo.toml`, `crates/circuit/src/circuit_drawer.rs`,
    `qiskit/primitives/primitive_job.py`, `qiskit/utils/parallel.py`.
  - `patches/qiskit-aer-0.17.2-emscripten.patch`: touches `CMakeLists.txt`,
    `cmake/dependency_utils.cmake`, `pyproject.toml`, `setup.py`,
    `qiskit_aer/backends/backend_utils.py`, `qiskit_aer/backends/wrappers/CMakeLists.txt`,
    `qiskit_aer/jobs/utils.py`, `src/framework/{blas_protos,lapack_protos,utils}.hpp`,
    and adds `wasm-deps/include/omp.h`.
  - Names follow `<pkg>-<version>-emscripten.patch`; `build.sh` builds the filename
    from the version variables.
- Outputs: `dist/qiskit-*.whl` and `dist/qiskit_aer-*.whl`, copied to
  `../public/wheels/`, plus `../public/wheels/manifest.json` (`{"wheels": [...]}`,
  qiskit first, then qiskit_aer).

## Invariants
- Patches are the source of truth. To change one, edit `src/<pkg>/`, rebuild, then
  regenerate the patch with `diff -ruN` against a pristine sdist, excluding build
  output and `.pyodide_build`. Confirm the pristine sdist plus the new patch equals the
  working tree.
- The patch is applied with `patch -p1` to a freshly extracted sdist each run, so
  edits made only inside `src/` are lost.
- Bumping a package version means renaming its patch (and regenerating it) together
  with the `*_VERSION` variable.
- The Pyodide version must match in three places: `package.json` (`pyodide`
  dependency), `PACKAGE_CDN` in `src/python/pyodide.worker.ts`, and `PYODIDE_VERSION`
  in `build.sh`. The host Python must be 3.14 to match Pyodide's.
- The OpenBLAS zip is verified against `OPENBLAS_SHA256`.
- Wheels in `../public/wheels/` are committed; rebuild only when bumping versions.
- `build.sh` rewrites only the qiskit and qiskit_aer entries of `public/wheels/manifest.json` and recomputes the `sha256` of every wheel; the other committed wheels (see `../public/wheels/README.md`) stay listed.

## Side Effects
- Network: PyPI (sdist metadata and downloads), jsDelivr (OpenBLAS), GitHub (nlohmann/json,
  spdlog), and the pyodide-build, emscripten and Rust toolchain downloads.
- Disk: creates `.venv/`, `sdists/`, `src/`, `deps/`, `dist/` and `*.log` here
  (gitignored); installs a Rust toolchain via rustup; deletes and recreates `src/<pkg>`
  on each run.
- Writes into `../public/wheels/`: the wheel files and `manifest.json`.
- Long and heavy (about 15 minutes).

## Verification
- Run: `npm run build:wasm` (about 15 minutes, needs network and heavy CPU; run
  from the repository root).
- There is no unit test suite. After a rebuild, check the app in a real browser per
  the root `CLAUDE.md` "Verifying changes" section (import `qiskit` and `qiskit_aer`
  and run a simulation).
