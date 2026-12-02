# app

## Overview

App-wide, UI-framework-level modules: branding, settings and color-mode state,
the Chakra theme, keyboard-shortcut helpers, and CodeMirror editor
extensions/themes.

## Interface

- `brand.ts`: `APP_NAME`, `APP_TITLE`, `APP_DESCRIPTION`, `APP_KEYWORDS`,
  `APP_AUTHOR`, `DEFAULT_SITE_URL` (also consumed by `vite-seo.ts`).
- `settings.ts` / `SettingsProvider.tsx`: `Settings`, `DEFAULT_SETTINGS`,
  `SETTINGS_KEY`, `ZOOM`, `FONT_SIZE`, `LINE_LENGTHS`, `SettingsContext`,
  `useSettings()`, `SettingsProvider` (includes `extraPackages`).
- `colorMode.ts` / `ColorModeProvider.tsx`: `ColorModeSetting`,
  `COLOR_MODE_KEY`, `ColorModeContext`, `useColorMode()`, `ColorModeProvider`.
- `system.ts`: `system` (Chakra v3 system), `MONO_FONT`.
- `shortcuts.ts`: `isMac`, `isFirefox`, `PALETTE_KEYS`, `FORMAT_KEYS`, `Keys`,
  `resolveKeys`, `keyLabels`, `formatKeys`, `matches`.
- `editorThemes.ts`: `darkPlus`, `lightPlus`, `editorTheme(mode)`,
  `bracketColors`, `terminalTheme` (VS Code Dark+/Light+).
- `rainbowBrackets.ts`: `rainbowBrackets` CodeMirror extension. `activeLine.ts`:
  `activeLine` view plugin.
- `autoImport.ts`: `importChange(state, statement)` returns the ChangeSpec that
  inserts an import statement.

## Invariants

- Hooks (`useSettings`, `useColorMode`) must be used under their providers (set
  up in `main.tsx`).
- Persisted keys are prefixed `qisplay:`.
- Shortcut `Keys` strings use the form `"Mod+Shift+p"` or `{ mac, other }`;
  reserved browser/OS keys must not be bound (see AGENTS.md).
- Rainbow-bracket colors must also target inner highlighter `span`s.
- Branding strings live only here (plus index.html, manifest, logos); UI text
  must never mention WebAssembly or Pyodide.

## Side Effects

- Reads/writes `localStorage` (settings, color mode).
- Providers set CSS/DOM attributes for theme and zoom; `shortcuts.ts` reads
  `navigator` at import time.

## Verification

- Run: `npx tsc -b` (typecheck) and `npm run lint` (oxlint, ~6 known benign
  warnings). There is no unit test suite; verify behaviour in headless Chromium
  per the repo AGENTS.md.
