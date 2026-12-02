# AGENTS.md

Instructions for coding agents working in this repository. `CLAUDE.md` is a
symlink to this file, so edit AGENTS.md.

QisPlay: a browser-only Python + Qiskit playground (React 19, Vite, Chakra UI
v3, CodeMirror 6, xterm.js, Dexie). Python is Pyodide (version pinned in
`package.json`) running in a Web Worker; qiskit/qiskit-aer are cross-compiled by
`build-wasm/`.

## Commands

```sh
npm run dev          # Vite on :5173 (predev copies Pyodide + file icons into public/)
npm run build        # tsc -b && vite build -> dist/ (Cloudflare Pages output)
npx tsc -b           # typecheck
npx oxlint           # lint; ~6 known benign warnings (refs read in callbacks, sync effects)
npm run build:wasm   # rebuild qiskit/qiskit-aer wheels (~15 min, needs python3.14 + rustup)
```

## Product rules from the owner

- **User-facing text:** never mention WebAssembly, wasm or Pyodide in UI text,
  status messages, examples, seed files or the user guide in `docs/`. Users
  should just see "Python". (Code comments, CONTRIBUTING.md and this file may.)
- **Naming:** the product name is **QisPlay** (sibling of QisLearn and
  QisDebug). It lives in `src/app/brand.ts`, `index.html`,
  `public/manifest.webmanifest` and the logo SVGs.
- **Attribution:** keep "Made with ❤️ by Krishna Upadhyay" in the footer status
  bar.
- **Familiarity:** follow VS Code conventions (shortcuts, Dark+/Light+ colors,
  Material file icons, command palette).
- **Git:** don't commit unless asked. Commit messages use Conventional Commits
  (`feat:`, `fix:`, `docs:`, `chore:`).
- **No server:** everything is client-side (IndexedDB), with no git integration
  and no backend.

## Where documentation goes

Each file has one reader. Put new text in the right one, and don't copy it
between them.

- **README.md:** visitors and users. What QisPlay is, its features in plain
  words, links to the site and the user guide, how to run it locally. No file
  paths, no code details, no package versions.
- **CONTRIBUTING.md:** human contributors. Setup, how the app fits together at
  the folder level, checking a change, shipping, the wheels, deploying.
- **AGENTS.md (this file):** coding agents. Rules, the architecture down to
  function names, gotchas and verification recipes.
- **Folder READMEs** (`src/python/README.md`, `build-wasm/README.md`…): that
  folder's files, interface, invariants and side effects.
- **`docs/`:** the user guide (Sphinx, qiskit-sphinx-theme). It's for users and
  follows the user-facing text rule.

Versions change often, so keep them out of prose. Name the file that pins a
version (`package.json`, `build-wasm/build.sh`, `pin` in
`OPTIONAL`, `public/wheels/optional-lock.json`) instead. `docs/release_notes.rst` is the exception, since it records
versions as they ship.

## Invariants

- `src/python/protocol.ts` is the only contract between the UI and the worker.
- The IndexedDB name and store layout in `src/workspace/db.ts` must match
  `public/sw.js`.
- COOP/COEP stay on (`vite.config.ts` for dev, `public/_headers` deployed).

## Architecture (where things live)

- **Worker:** `src/python/pyodide.worker.ts` boots Pyodide and installs
  packages: Pyodide's own packages from jsDelivr, and every wheel in
  `public/wheels/manifest.json` (qiskit, qiskit-aer and the PyPI ones,
  rustworkx, dill, stevedore, pylatexenc, typing-extensions) in one micropip
  call, so startup makes no PyPI request; PyPI is used only for optional
  packages. `scripts/check-wheels.mjs` (run by predev/prebuild) verifies the
  wheel hashes, that `public/wheels/requirements.txt` (the Qiskit pins the
  Qiskit Ecosystem reads; build.sh writes it) matches the manifest, and that the
  Pyodide version agrees in `package.json`'s install, `PACKAGE_CDN` and
  `build.sh`. `OPTIONAL` packages (in `src/python/packageSpecs.ts`:
  qiskit-algorithms, qiskit-qasm3-import, qiskit-ibm-runtime, pandas, sympy,
  qisdebug, black, icecream) are opt-in, except that a first visit starts with
  qiskit-ibm-runtime (`DEFAULT_SETTINGS.extraPackages`): the Packages
  panel (`optionalPackages.ts`, `settings.extraPackages`) sends `install-tool`,
  and the added ones install after "ready". A run that uses one that isn't added
  only gets a hint. Black powers Format document (`format` message, `_format` in
  bootstrap.py; `FORMAT_KEYS` avoids macOS's ⌥⇧F). Pyodide packages that
  micropip would pull in go in `needs`, because otherwise its loader prints
  "Loading …" into the user's output. pydantic comes from PyPI (`pypi` in its
  entry), because qiskit-ibm-runtime rejects Pyodide's older build. An
  `OPTIONAL` entry's `constraints` go to micropip: qiskit-ibm-runtime holds back
  ibm-cloud-sdk-core/ibm-platform-services, whose new releases need a newer
  python-dateutil than the one matplotlib has already loaded from Pyodide (a
  loaded package can't be upgraded). **Lock:** the PyPI ones install from
  `public/wheels/optional-lock.json` (exact wheel URLs plus the Pyodide packages
  they need, installed with `deps=False`), so adding one never queries PyPI's
  index. `npm run lock:packages` (`scripts/lock-packages.mjs`) regenerates it by
  installing each the way `needs`/`pypi`/`pin`/`constraints` describe; run it
  after changing an `OPTIONAL` entry or bumping Pyodide. `check-wheels.mjs`
  fails when it's missing an entry, made for another Pyodide, or off a `pin`.
  Without an entry, install() falls back to resolving on PyPI.
  `QiskitRuntimeService` is patched to raise,
  since IBM's APIs send no CORS headers. It then handles `run` / `console` /
  `complete` / `is-complete` messages. Output messages carry a `target` (`run`
  or `console`).
- **Runner:** `src/python/bootstrap.py` is written into the worker's virtual
  filesystem at `/opt/qisplay/_runner.py`.
  - **Project sync:** syncs the project to `/home/user/project` on every run.
  - **Runs:** `_run` uses a fresh namespace; `_console` uses a persistent one.
  - **Changed files:** returns the files the code wrote.
  - **Tracebacks:** hides runner frames.
  - **Figures:** sends figures as PNGs. matplotlib isn't imported at startup
    (it takes about 2.5 s): its backend is `figures.py` (`module://_figures`), and
    `_patch_show` also patches `plt.show` for code that switches to Agg itself.
  - **Warm-up:** after "ready" the worker's `warmUp()` imports matplotlib.pyplot,
    qiskit and qiskit_aer (`_WARM_UP`), one per task and after any install, so
    "ready" comes about 2.5 s sooner and the first run skips `import qiskit`.
  - **Completions:** `_complete` uses Jedi plus auto-import candidates.
    - **Library index:** built lazily on the first completion from
      `_INDEX_MODULES`.
    - **Aliases:** `_ALIASES` (np, plt…).
    - **Project files:** top-level defs found with an AST scan.
    - **Editor side:** `src/app/autoImport.ts` inserts the import statement.
    - **Freshness:** App sends a debounced `sync` so the project on disk stays
      current for Jedi.
- **GUI windows:** `src/python/webview.py` is a pywebview stand-in, importable
  as `webview`. `start()` doesn't block: it posts `window-open` with the HTML
  and the js_api's method names. `PyWindowDialog` shows the page in a sandboxed
  iframe (`allow-scripts` only), injects `window.pywebview.api`, and sends each
  call to the worker (`window-call` → `webview._call`). Calls queue behind a
  running script. `url=` pages on disk are inlined (ES modules become blob URLs
  behind an import map). qisdebug's `start(view="gui")` window opens through
  this.
- **qisdebug:** pinned (`pin` in `OPTIONAL`) because `_patch_qisdebug` in
  bootstrap.py appends patches to its modules: analysis and the window run
  in-process (it would spawn processes). (qisdebug itself runs its simulations
  inline when no thread can start.) Its window's copy buttons fall back to the
  page's clipboard API, which the dialog's iframe allows with
  `allow="clipboard-write"`. `_script_ended` ends a recording when a script
  finishes, like its atexit hook. A console line `qisdebug <args>` (or
  `!qisdebug …`) runs its CLI (`_console_command`); `run`'s child process
  becomes an in-process `_startup._main`, and `os.environ` is restored after
  each command (`--baseline` sets a variable). The header's Debug menu and the
  palette's `QisDebug: …` commands come from `DEBUG_ACTIONS`
  (`src/python/qisdebugActions.ts`) and just submit those lines. **Upgrading
  it:** bump the `pin` and run `npm run lock:packages`, then diff the old and new wheels for the functions the
  patches wrap (`session.stop`, `viewer.open_view`/`rerun_refusal`,
  `cli.main.startup_hook_fires`/`_run_script`, `_startup._main`). Then run a
  script with `qisdebug.start(view="gui")` and every Debug menu action in the
  browser.
- **Workspace:** `src/workspace/`
  - **`db.ts`:** Dexie DB `py-wasm`. Its schema is v2; v2 deleted the old `runs`
    table, so never reuse that name.
  - **`workspace.ts`:** file and project operations.
  - **`projectArchive.ts`:** zip export/import with the `.qisplay/project.json`
    manifest.
  - **`backgroundSave.ts`** and **`public/sw.js`:** save on tab close.
- **`src/App.tsx`:** a single `commands` array drives the global shortcuts, the
  palette and the help dialog. Add new commands there, with `keys` written as
  `"Mod+Shift+p"` or `{ mac, other }`.

- **Templates:** `src/templates/catalog.ts` reads the public
  `kriss-u/qisplay-templates` repo through jsDelivr: `index.json` from
  `cdn.jsdelivr.net/gh/…@latest`, whose `x-jsd-version` header names the tag the
  files are then fetched at (the data API fails to list versions for kriss-u
  repos, so don't use it). Projects made from one carry `Project.template`
  (`{ id, version, ref }`, also exported in the zip manifest), and a higher
  catalog `version` shows the "Template updated" notice (fresh copy, never a
  merge). The gallery is `TemplateGallery.tsx`; `?collection=` / `?template=`
  open it and `?templates=<ref>` previews a commit. The templates repo lives at
  `../qisplay-templates`.

- **Splash:** `index.html` has a loading splash (`#splash`, outside `#root`) whose
  Bloch-sphere vector is animated by an inline script; `hideSplash()` in
  `src/main.tsx` fades it out after the app paints. Keep its text short.

- **SEO:** `vite-seo.ts` injects meta/JSON-LD/GA4 and emits sitemap.xml +
  robots.txt; copy comes from `src/app/brand.ts`. Use `%APP_TITLE%` /
  `%APP_DESCRIPTION%` in index.html. Env: `SITE_URL`, `VITE_GA_ID`. Keep GA on
  gtag.js (no GTM, COEP).

- **Docs:** `docs/` is a Sphinx user guide (qiskit-sphinx-theme,
  `html_theme =
  "qiskit-ecosystem"` plus the `qiskit_sphinx_theme` extension,
  which links furo's CSS). It documents using the app, not code members, and
  follows the UI text rules (no wasm/Pyodide). Build:
  `sphinx-build -W -b html docs docs/_build/html`. Layout follows the Ecosystem
  template (getting_started, tutorials/, how_to/, explanations/, release_notes;
  no API reference). `.github/workflows/docs.yml` deploys it to GitHub Pages
  (kriss-u.github.io/QisPlay) on pushes to main touching docs/. Add a release
  note with each user-facing change; CONTRIBUTING.md's "Shipping a user-facing
  change" lists the walkthrough step, release note and guide page that go with
  one.

## Gotchas learned the hard way

- **Cross-origin isolation:** COOP/COEP headers are required for the Stop
  button's SharedArrayBuffer. They're set in `vite.config.ts` (dev/preview) and
  `public/_headers` (Cloudflare). Anything loaded cross-origin must be CORS/CORP
  enabled.
- **JS `null` in Pyodide:** it becomes `JsNull` in Python, not `None`. Send
  folders as a separate `dirs` list, as the protocol already does.
- **Controlled CodeMirror values:** `@uiw/react-codemirror` applies a controlled
  `value` lazily while the user types. To clear or replace text
  programmatically, dispatch through `view` (see ConsolePanel).
- **Global shortcuts:** the handler skips `e.defaultPrevented`, so editor
  keymaps win. On macOS CodeMirror also binds the Emacs-style ⌃ keys
  (⌃F/B/P/N/A/E/D/K… and their ⇧ versions, which select), and they run first. A
  ⌃ shortcut there needs its own entry in the editor keymap (`Prec.highest`), as
  Format does. Test macOS keys by faking `navigator.platform = "MacIntel"` with
  an init script, and use `Meta+a` for select all.
- **Reserved keys:** before adding a shortcut, check it isn't reserved. Pages
  never receive these:
  - **Browser tabs and windows:** `Mod+N/T/W` (with or without Shift),
    `Ctrl+Tab`, `Ctrl+PgUp/PgDn`, and `⌘⌥←/→` on macOS Chrome.
  - **Firefox:** `Mod+Shift+P` (private window).
  - **macOS:** `⌘H/M/Q`, `⌘Tab` and `⌘\``.

  Prefer VS Code's own alternative, show the working key per browser or platform
  (see `PALETTE_KEYS`), and update the help dialog list.
- **Syntax highlighting overrides marks:** the highlighter wraps tokens in its
  own spans, so decoration colors (e.g. rainbow brackets) must also target the
  inner `span`.
- **Vite and deps:** after `npm install` while `npm run dev` is running, Vite
  may serve "504 Outdated Optimize Dep". Restart it, and
  `rm -rf node_modules/.vite` if needed.
- **Renamed modules:** Vite can keep a stale module graph after a file is
  renamed or deleted. Restart the dev server.
- **No threads:** Pyodide can't start threads or processes. Code needing them is
  patched (see below) or must run synchronously.
- **Assets from node_modules:** `public/pyodide/` and `public/file-icons/` are
  copied there by `scripts/`, so don't edit or commit them.

## qiskit / qiskit-aer wheels

- **Patches are the source of truth:** `build-wasm/patches/*.patch` hold every
  change to the upstream sources, and `build.sh` re-extracts the sdists and
  applies them.
  - **Changing a patch:** edit `build-wasm/src/<pkg>/`, rebuild, then regenerate
    the patch with `diff -ruN` against a pristine sdist, excluding build output
    and `.pyodide_build`.
  - **Checking it:** confirm the patched pristine sdist equals the working tree.
- **Committed wheels:** the wheels in `public/wheels/` are committed, because
  Pages can't build them. Rebuild only when bumping versions. If Pyodide is
  bumped, the pinned version must change together in `package.json`,
  `PACKAGE_CDN` in the worker, and `build.sh`.

## Verifying changes

There's no unit test suite. Verify in a real browser with headless Chromium plus
playwright-core:
`~/.cache/ms-playwright/chromium_headless_shell-*/…/chrome-headless-shell`.
Install playwright-core in a scratch dir, not in this project.

- **Assertions:** read terminal text via `.xterm-rows` `innerText`
  (`textContent` has no newlines). Fail on any page or console error. The
  terminals use the WebGL renderer, which has no `.xterm-rows`; launch Chromium
  with `--disable-webgl
  --disable-webgl2` so they fall back to the DOM
  renderer.
- **Python logic:** test the wheels and runner headlessly in Node by importing
  `node_modules/pyodide/pyodide.mjs` with `packageBaseUrl` set to the jsDelivr
  URL. Run it from a scratch dir, because Pyodide caches wheels into the working
  directory.
