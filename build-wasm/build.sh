#!/usr/bin/env bash
# Cross-compiles qiskit and qiskit-aer to WebAssembly wheels for Pyodide 314.0.8
# and copies them into ../public/wheels. Re-runnable; work files stay in this folder.
#
# Requirements: a host Python 3.14 (must match Pyodide's), rustup, cmake, git, curl.
set -euo pipefail
cd "$(dirname "$0")"

PYODIDE_VERSION=314.0.8
QISKIT_VERSION=2.6.2
AER_VERSION=0.18.4
OPENBLAS_ZIP=libopenblas-0.3.31.zip
OPENBLAS_SHA256=5749b13537da6f03343c34269eb3e922349910883bf90895df0533ab95de9d96

# --- toolchain -------------------------------------------------------------
if [ ! -x .venv/bin/pyodide ]; then
  python3.14 -m venv --without-pip .venv
  pip3 --python .venv/bin/python install pip pyodide-build
fi
# shellcheck disable=SC1091
. .venv/bin/activate
pyodide xbuildenv install "$PYODIDE_VERSION"
pyodide xbuildenv install-emscripten
RUST_TOOLCHAIN=$(pyodide config get rust_toolchain)
rustup toolchain install "$RUST_TOOLCHAIN" --profile minimal --target wasm32-unknown-emscripten
export RUSTUP_TOOLCHAIN=$RUST_TOOLCHAIN

mkdir -p sdists src deps/dl deps/include deps/lib dist

sdist() { # name version -> path of the downloaded sdist
  local url
  url=$(curl -sf "https://pypi.org/pypi/$1/$2/json" |
    python3 -I -c "import json,sys;print([u['url'] for u in json.load(sys.stdin)['urls'] if u['packagetype']=='sdist'][0])")
  [ -f "sdists/$(basename "$url")" ] || curl -sfL "$url" -o "sdists/$(basename "$url")"
  echo "sdists/$(basename "$url")"
}

fresh_src() { # sdist dir patch
  rm -rf "src/$2"
  tar xzf "$1" -C src
  patch -d "src/$2" -p1 < "patches/$3"
}

# --- qiskit (Rust / PyO3) ---------------------------------------------------
fresh_src "$(sdist qiskit "$QISKIT_VERSION")" "qiskit-$QISKIT_VERSION" "qiskit-$QISKIT_VERSION-emscripten.patch"
(cd "src/qiskit-$QISKIT_VERSION" && QISKIT_BUILD_PROFILE=release pyodide build -o ../../dist .)

# --- qiskit-aer (C++ / pybind11 / CMake) ------------------------------------
if [ ! -f deps/lib/libopenblas.so ]; then
  curl -sfL "https://cdn.jsdelivr.net/pyodide/v$PYODIDE_VERSION/full/$OPENBLAS_ZIP" -o deps/dl/openblas.zip
  echo "$OPENBLAS_SHA256  deps/dl/openblas.zip" | sha256sum -c
  unzip -o -q deps/dl/openblas.zip -d deps/dl/openblas
  cp deps/dl/openblas/libopenblas.so deps/lib/
fi
if [ ! -d deps/include/nlohmann ]; then # versions pinned by qiskit-aer's conan setup
  curl -sfL https://github.com/nlohmann/json/archive/refs/tags/v3.1.1.tar.gz | tar xz -C deps/dl
  curl -sfL https://github.com/gabime/spdlog/archive/refs/tags/v1.9.2.tar.gz | tar xz -C deps/dl
  cp -r deps/dl/json-3.1.1/single_include/nlohmann deps/include/
  cp -r deps/dl/spdlog-1.9.2/include/spdlog deps/include/
fi
AER_DIR="qiskit_aer-$AER_VERSION"
fresh_src "$(sdist qiskit-aer "$AER_VERSION")" "$AER_DIR" "qiskit-aer-$AER_VERSION-emscripten.patch"
mkdir -p "src/$AER_DIR/wasm-deps"
cp -r deps/include deps/lib "src/$AER_DIR/wasm-deps/"
(cd "src/$AER_DIR" && pyodide build -o ../../dist .)

# --- install into the app ----------------------------------------------------
# Only this build's versions: dist/ keeps wheels from earlier builds, and the
# app's older qiskit wheels are replaced, not kept beside the new ones.
rm -f ../public/wheels/qiskit-*.whl ../public/wheels/qiskit_aer-*.whl
cp "dist/qiskit-$QISKIT_VERSION-"*.whl "dist/qiskit_aer-$AER_VERSION-"*.whl ../public/wheels/
(
  cd ../public/wheels
  python3 -I - <<'EOF'
import glob, hashlib, json
# Keep the other committed wheels (rustworkx, dill, ...); only the qiskit ones are rebuilt here.
old = json.load(open("manifest.json"))["wheels"]
kept = [w for w in old if not w.startswith(("qiskit-", "qiskit_aer-"))]
wheels = kept + sorted(glob.glob("qiskit-*.whl")) + sorted(glob.glob("qiskit_aer-*.whl"))
# scripts/check-wheels.mjs verifies these hashes before dev and build.
sha256 = {w: hashlib.sha256(open(w, "rb").read()).hexdigest() for w in wheels}
json.dump({"wheels": wheels, "sha256": sha256}, open("manifest.json", "w"), indent=2)
print("manifest:", wheels)
# requirements.txt states the same pins in pip's syntax, which is where tools that read
# a repository (the Qiskit Ecosystem's checks) look for the qiskit dependency.
pins = sorted("{}=={}".format(*w.split("-")[:2]).replace("_", "-").lower() for w in wheels)
with open("requirements.txt", "w") as f:
    f.write(
        "# The wheels in this folder, which QisPlay installs into its in-browser Python at startup.\n"
        "# It states QisPlay's Qiskit dependency; it is not a way to install QisPlay.\n"
        "# Written by build-wasm/build.sh, checked against manifest.json by scripts/check-wheels.mjs.\n"
    )
    f.write("".join(p + "\n" for p in pins))
EOF
)
