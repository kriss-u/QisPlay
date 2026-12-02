# components

## Overview

React UI components for the IDE shell: editor, output terminal, console, file
explorer, command palette, dialogs, settings, packages panel, template gallery,
walkthrough and the Python GUI-window dialog.

## Interface

- Editing: `CodeEditor`, `EditorPane`, `FileExplorer`, `NewEntryRow`,
  `FileIcon`, `ContextMenu` (`MenuItems`), `useFileActions`.
- Output: `OutputTerminal` (xterm.js, ref handle), `ConsolePanel` (ref handle
  `ConsoleHandle`), `PyWindowDialog` (sandboxed iframe for `webview` windows).
- Navigation and dialogs: `CommandPalette` (`KeyCombo`), `ShortcutsDialog`,
  `SettingsDialog`, `ProjectMenu`, `PackagesPanel`, `StorageNotice` (the
  always-visible status bar notice that projects live only in this browser, and
  its dialog: Download as .zip, the browser's persistence state, Ask the browser
  again), `DialogProvider`/`Toaster` (`dialogs.tsx`), `dialogContext.ts`
  (`useDialogs`, `PromptOptions`, `ConfirmOptions`), `toast.ts` (`toaster`,
  `showError`).
- Templates: `TemplateGallery`, `TemplateUpdateNotice`,
  `projectArchiveActions.ts` (`exportProject`, `openTemplate`, `importProject`).
- Onboarding: `Walkthrough`, `walkthroughSteps.ts` (`STEPS`, `LATEST`,
  `WELCOME`, `WHATS_NEW`, `DONE`, `CAUGHT_UP`), `Logo`.

## Invariants

- Controlled CodeMirror values apply lazily while typing; clear/replace text by
  dispatching through the `view` (see `ConsolePanel`).
- Global shortcuts skip `e.defaultPrevented`, so editor keymaps win; macOS
  Emacs-style Ctrl keys need explicit `Prec.highest` entries.
- Syntax-highlight colors must target inner spans.
- `PyWindowDialog` iframe is sandboxed with `allow-scripts` only.
- User-facing text must say "Python" and never mention WebAssembly/wasm/Pyodide;
  keep the "Made with ❤️ by Krishna Upadhyay" attribution (rendered in App).
- Walkthrough steps have a `since` revision. The browser stores the newest one
  it finished in `qisplay:walkthrough-done`, and a returning visitor sees only
  newer steps (using their `news` text) as "What's new". Steps spotlight
  `data-tour="<id>"` elements that are always on screen.
- Terminals use the WebGL renderer (DOM fallback needed in tests).

## Side Effects

- DOM/xterm rendering, toasts, dialogs; calls into `workspace`, `python` and
  `templates` modules (file reads/writes, runs, downloads, file pickers);
  `StorageNotice` stores `qisplay:storage-notice-seen` in localStorage and reads
  `navigator.storage` and `navigator.permissions`.

## Verification

- Run: `npx tsc -b` (typecheck) and `npm run lint` (oxlint, ~6 known benign
  warnings). There is no unit test suite; verify behaviour in headless Chromium
  per the repo AGENTS.md.
