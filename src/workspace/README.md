# workspace

## Overview
Client-side persistence and project/file operations on IndexedDB (Dexie), plus zip import/export and save-on-close.

## Interface
- `db.ts`: Dexie DB `py-wasm` (schema v2); `Project`, `TemplateOrigin`, `FileEntry`, `FileContent`, `Setting`, `db`, `getSetting`, `setSetting`, `requestPersistentStorage` (asks the browser to keep our data once per page load; called by `useWorkspace` only; resolves to whether it is persistent), `retryPersistentStorage` (asks again, outside that once-per-load answer), `persistentStorageState` (the Permissions API's `persistent-storage` state as `"granted" | "denied" | "unknown"`), `PersistentState`.
- `workspace.ts`: `WorkspaceError`, `createProject`, `renameProject`, `uniqueProjectName`, `dismissTemplateUpdate`, `deleteProject`, `createEntry`, `writeFile`, `renameEntry`, `copyEntry`, `deleteEntry`, `uniquePath`, `downloadBlob`.
- `useWorkspace.ts`: `useWorkspace()` React hook, `Workspace`.
- `projectArchive.ts`: `MANIFEST_PATH` (`.qisplay/project.json`), `ProjectManifest`, `exportProjectZip`, `importProjectZip`, `pickZipFile`, `ImportResult`.
- `backgroundSave.ts`: `PendingEdit`, `registerSaveWorker`, `handOff`, `clearJournal`, `replayJournal` (works with `public/sw.js`).
- `paths.ts`: `basename`, `dirname`, `join`, `ancestors`, `isInside`, `validateName`, `isPython`, `imageType`.
- `seed.ts`: `WELCOME_FILES`.

## Invariants
- Never reuse the deleted v2 `runs` table name in the Dexie schema.
- Folders are explicit entries so empty folders persist.
- Unsaved edits are journaled synchronously to localStorage and replayed on next visit if the service worker missed them.
- Zip exports carry the `.qisplay/project.json` manifest (including template origin).
- Everything is client-side; no backend or git integration.

## Side Effects
- Reads/writes IndexedDB and localStorage; registers a service worker; requests persistent storage (once at startup, and again only when the person presses Ask the browser again).
- `downloadBlob` triggers browser downloads.

## Verification
- Run: `npx tsc -b` (typecheck) and `npm run lint` (oxlint, ~6 known benign warnings). There is no unit test suite; verify behaviour in headless Chromium per the repo CLAUDE.md.
