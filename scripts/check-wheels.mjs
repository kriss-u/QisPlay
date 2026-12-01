// Fails `npm run dev` and `npm run build` when the committed wheels can't be trusted:
// a wheel in public/wheels/manifest.json is missing or doesn't match its SHA-256, or the
// three places that pin the Pyodide version disagree. The wheels are built for one Pyodide
// release, so a routine `npm update pyodide` would otherwise break every start silently.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];

const wheelsDir = join(root, "public", "wheels");
const manifest = JSON.parse(readFileSync(join(wheelsDir, "manifest.json"), "utf8"));
for (const wheel of manifest.wheels ?? []) {
  const file = join(wheelsDir, wheel);
  if (!existsSync(file)) {
    errors.push(`${wheel} is listed in manifest.json but missing`);
    continue;
  }
  const expected = manifest.sha256?.[wheel];
  if (!expected) errors.push(`${wheel} has no sha256 in manifest.json`);
  else if (createHash("sha256").update(readFileSync(file)).digest("hex") !== expected) {
    errors.push(`${wheel} doesn't match its sha256 in manifest.json`);
  }
}

// requirements.txt restates the manifest's pins for tools that read the repository (the
// Qiskit Ecosystem's checks), so it must name exactly the wheels' names and versions.
const pin = (wheel) => wheel.split("-").slice(0, 2).join("==").replaceAll("_", "-").toLowerCase();
const expectedPins = (manifest.wheels ?? []).map(pin).sort();
const requirementsFile = join(wheelsDir, "requirements.txt");
const declaredPins = existsSync(requirementsFile)
  ? readFileSync(requirementsFile, "utf8")
      .split("\n")
      .map((line) => line.split("#")[0].trim())
      .filter(Boolean)
      .sort()
  : null;
if (!declaredPins) errors.push("public/wheels/requirements.txt is missing");
else if (declaredPins.join("\n") !== expectedPins.join("\n")) {
  errors.push(
    `public/wheels/requirements.txt doesn't match manifest.json: expected ${expectedPins.join(", ")}; found ${declaredPins.join(", ")}`,
  );
}

const installed = JSON.parse(readFileSync(join(root, "node_modules", "pyodide", "package.json"), "utf8")).version;
const pins = {
  "node_modules/pyodide": installed,
  "PACKAGE_CDN in src/python/pyodide.worker.ts": readFileSync(join(root, "src/python/pyodide.worker.ts"), "utf8").match(
    /PACKAGE_CDN = "[^"]*\/v([\d.]+)\//,
  )?.[1],
  "PYODIDE_VERSION in build-wasm/build.sh": readFileSync(join(root, "build-wasm/build.sh"), "utf8").match(
    /^PYODIDE_VERSION=([\d.]+)/m,
  )?.[1],
};
if (new Set(Object.values(pins)).size !== 1) {
  errors.push(`Pyodide versions differ: ${Object.entries(pins).map(([k, v]) => `${k} = ${v ?? "not found"}`).join("; ")}`);
}

if (errors.length) {
  console.error(`check-wheels: ${errors.length} problem(s)\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
console.log(`checked ${manifest.wheels.length} wheels and the Pyodide version (${installed})`);
