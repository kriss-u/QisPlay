# src

## Overview

Application source for QisPlay, a browser-only Python + Qiskit playground (React
19, Vite, Chakra UI v3, CodeMirror 6, xterm.js, Dexie). `App.tsx` composes the
workspace, Python runtime and UI components and owns the single `commands` array
that drives global shortcuts, the command palette and the help dialog.

## Interface

- `main.tsx`: entry; registers the save service worker and mounts providers
  (Chakra, ColorMode, Settings, Dialog) around `<App />`.
- `App.tsx`: default export `App`; the `commands` array (add new commands there,
  with `keys` as `"Mod+Shift+p"` or `{ mac, other }`).
- `examples.ts`: `Example`, `EXAMPLES` (sample programs).
- `index.css`: global styles.
- Subpackages:
  - [app](./app/README.md): branding, settings, color mode, theme, shortcuts,
    editor extensions.
  - [components](./components/README.md): React UI components.
  - [python](./python/README.md): worker-hosted Python runtime and message
    protocol.
  - [templates](./templates/README.md): template catalog client.
  - [workspace](./workspace/README.md): IndexedDB projects/files, zip archive,
    background save.

## Invariants

- Dependency direction: `App`/`components` depend on `app`, `python`,
  `templates`, `workspace`; `templates` depends on `workspace`; `workspace` does
  not import components (`python/usePython.ts` imports only the `Stream` type
  from `OutputTerminal`); `workspace` imports `app/brand`.
- Everything runs client-side; no server or git integration.
- User-facing text says "Python" only (no WebAssembly/wasm/Pyodide); product
  name is QisPlay; footer keeps "Made with ❤️ by Krishna Upadhyay".
- Follow VS Code conventions for shortcuts, colors, icons and palette.

## Side Effects

- Mounts the React app, registers a service worker, uses IndexedDB/localStorage,
  spawns the Python Web Worker, and fetches template data and packages over the
  network.

## Verification

- Run: `npx tsc -b` (typecheck) and `npm run lint` (oxlint, ~6 known benign
  warnings). There is no unit test suite; verify behaviour in headless Chromium
  per the repo AGENTS.md.
