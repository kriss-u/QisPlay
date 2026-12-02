# public

## Overview

Static assets served from the site root by Vite and deployed as-is to Cloudflare
Pages. The only executable source here is the service worker `sw.js`; everything
else is icons, fonts, headers and manifests. `public/pyodide/` and
`public/file-icons/` are gitignored and copied from `node_modules` by the
`predev` scripts, so never edit or commit them.

## Interface

- `sw.js`: service worker registered by the app. Handles one message,
  `{ type: "save-edits", edits: [{ projectId, path, content, savedAt }] }`,
  posted by the page on `pagehide` / `visibilitychange`. It opens the Dexie
  IndexedDB `py-wasm`, and for each edit writes `content` and `updatedAt` into
  the `files` store.
- `_headers`: Cloudflare Pages response headers. Sets
  `Cross-Origin-Opener-Policy: same-origin` and
  `Cross-Origin-Embedder-Policy: require-corp` (cross-origin isolation for the
  Stop button's SharedArrayBuffer), `nosniff`, a referrer policy, immutable
  caching for `/assets/*`, `no-cache` for `/sw.js`, and `X-Robots-Tag: noindex`
  on the `*.pages.dev` mirror.
- `manifest.webmanifest`: PWA manifest (name QisPlay, standalone display,
  192/512/maskable icons).
- Icons and images: `favicon.ico`, `favicon.svg`, `logo.svg`,
  `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`,
  `icon-maskable-512.png`, `og-image.png`.
- `fonts/`: self-hosted JetBrains Mono (regular, bold, italic woff2, plus the
  OFL license).
- [`wheels/`](./wheels/README.md): committed wheels (qiskit, qiskit-aer and the
  PyPI ones) and `manifest.json`, read by the worker. See its README.
- `pyodide/`, `file-icons/`: generated, gitignored (not documented here).

## Invariants

- `_headers` must keep COOP and COEP. Anything the page loads cross-origin must
  be CORS/CORP enabled, or it will be blocked.
- `sw.js` has no `fetch` handler: nothing is cached or intercepted.
- `sw.js` never creates or upgrades the database (`onupgradeneeded` aborts). The
  DB name `py-wasm`, the `files` store and its `[projectId, path]` key must
  match `src/workspace/db.ts`.
- `sw.js` only updates files that still exist, are `kind === "file"`, and have
  `updatedAt < edit.savedAt`, so it never overwrites newer saves.
- `/sw.js` stays `no-cache` so updates roll out promptly.
- Product name in `manifest.webmanifest` and the logos stays "QisPlay" (see
  `src/app/brand.ts`).
- Wheel files listed in `wheels/manifest.json` are committed because Pages
  cannot build them; rebuild only via `npm run build:wasm`.

## Side Effects

- `sw.js` calls `skipWaiting()` and `clients.claim()`, taking control of open
  tabs immediately, and writes to IndexedDB `py-wasm` after the tab closes
  (`waitUntil`).
- Everything else is read-only static content; `_headers` changes response
  headers on deploy and in no other way affects runtime.

## Verification

- Run: `npx tsc -b` and `npm run lint` (no unit tests; `sw.js` is plain JS
  outside the TypeScript project). Check headers and save-on-close in a real
  browser per AGENTS.md.
