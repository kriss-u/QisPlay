# Local wheels

The worker installs every wheel in `manifest.json` at startup, in one `micropip.install` call, so
startup makes no request to PyPI. They are committed because Cloudflare Pages can't build them.

- **qiskit and qiskit-aer** are cross-compiled by `npm run build:wasm` (`build-wasm/build.sh`),
  which rewrites the qiskit entries of the manifest and keeps the others.
- **dill, stevedore, pylatexenc, rustworkx and typing-extensions** are the PyPI wheels below,
  downloaded once. typing-extensions 4.16 is here, ahead of Pyodide's 4.15, because PyPI's
  pydantic (used by qisdebug and qiskit-ibm-runtime) needs it and micropip can't upgrade the
  package once the older one is installed.
- **python-dateutil** comes from the Pyodide distribution (a matplotlib dependency).

`optional-lock.json` is different: it lists the exact PyPI wheels (by URL, not committed
here) that each optional package installs, written by `npm run lock:packages`.

`requirements.txt` states the same pins in pip's syntax (`qiskit==2.6.2`, ...). It is how QisPlay
declares its Qiskit dependency to tools that read the repository, such as the Qiskit Ecosystem's
checks, and is not used to install anything. `build-wasm/build.sh` rewrites it with the manifest.

`manifest.json` also holds a `sha256` for every wheel. `scripts/check-wheels.mjs` checks them (and that the Pyodide version pins agree) before `npm run dev` and `npm run build`, because the wheels are built for one Pyodide release: after `npm update pyodide`, rebuild or replace them and update the pins. A wheel whose content changes must get a new filename, so a cache can never serve stale bytes.

| Wheel | SHA-256 (matches PyPI) |
| --- | --- |
| `dill-0.4.1-py3-none-any.whl` | `1e1ce33e978ae97fcfcff5638477032b801c46c7c65cf717f95fbc2248f79a9d` |
| `pylatexenc-2.11-py2.py3-none-any.whl` | `e78e7391d6c104f1ed150e21cfaa58016cdb50aa54406a2eecb793649ffdfdd0` |
| `rustworkx-0.18.1-cp310-abi3-pyemscripten_2026_0_wasm32.whl` | `67dcdfcc3dfc8262f7627d2b3ae85ac74de1b1dcababf637a1116444c4adb621` |
| `stevedore-5.10.0-py3-none-any.whl` | `47c48dc09e75933106c1bba0a7690eef3b5acecdb807df6d47cc40b2532fa927` |
| `typing_extensions-4.16.0-py3-none-any.whl` | `481caa481374e813c1b176ada14e97f1f67a4539ce9cfeb3f350d78d6370c2e8` |

To update one, download the new wheel from PyPI (a pure wheel, or the `pyemscripten_2026_0_wasm32`
one for rustworkx), replace the file, update `manifest.json`, `requirements.txt` and this table, and check that a cold
start still makes no request to `pypi.org` or `files.pythonhosted.org`.
