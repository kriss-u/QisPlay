# Contributing to QisPlay

Thanks for helping out. This guide covers setting up, how the app works, checking a
change and opening a pull request. Bugs and ideas go in
[GitHub issues](https://github.com/kriss-u/QisPlay/issues).

## Setup

You need Node.js, at the version in `.node-version` (the current LTS).

```sh
npm install        # also copies the Python runtime and file icons into public/
npm run dev        # http://localhost:5173
npm run build      # static site in dist/
npx tsc -b         # typecheck
npx oxlint         # lint (about 6 known, harmless warnings)
```

Rebuilding the Qiskit wheels needs more; see [Qiskit wheels](#qiskit-wheels).

## Optional packages

The packages people add in the Packages panel are defined in
`src/python/packageSpecs.ts`. Those from PyPI install from exact wheels listed in
`public/wheels/optional-lock.json`, so a new upstream release can't break them and
adding one doesn't wait on PyPI's index. After changing a package there, or upgrading
Pyodide, regenerate the lock and commit it:

```sh
npm run lock:packages   # a few minutes
```

`npm run dev` and `npm run build` fail if the lock is out of date.

## How it works

QisPlay is a static React site with no backend. Python is
[Pyodide](https://pyodide.org) (CPython compiled to WebAssembly) running in a Web
Worker. Projects live in the browser's IndexedDB.

| Folder | What's there |
| --- | --- |
| `src/` | The React app. `App.tsx` holds the layout and the list of commands behind the shortcuts and the command palette. |
| `src/python/` | The worker that boots Python and installs packages, and the Python runner it uses for runs, the console and completions. |
| `src/workspace/` | Projects and files in IndexedDB, `.zip` import and export, and saving on tab close. |
| `src/templates/` | Reads the template catalog from [qisplay-templates](https://github.com/kriss-u/qisplay-templates). |
| `src/components/` | The editor, terminals, explorer, palette, dialogs and the walkthrough. |
| `public/wheels/` | Committed wheels for qiskit, qiskit-aer and a few PyPI packages. |
| `build-wasm/` | The script and patches that build the qiskit and qiskit-aer wheels. |
| `docs/` | The user guide (Sphinx). |

Each folder has its own README with its files, rules and side effects.

## Checking a change

There's no unit test suite. Typecheck and lint, then try the change in the app itself.
For anything that touches Python, also try it in the console. Automated checks use
headless Chromium with playwright-core; [AGENTS.md](AGENTS.md#verifying-changes) has the
details.

`docs/browser-checks.md` lists the checks to run by hand in Chromium, Firefox and
Safari before a course lab goes live.

## Writing for users

- The UI only ever says "Python". Don't mention WebAssembly, wasm or Pyodide in UI
  text, messages, examples or the user guide.
- Follow VS Code: its shortcuts, colors, icons and command palette. Check that a new
  shortcut isn't one the browser or OS keeps for itself (`Ctrl+N`, `Ctrl+W`,
  `Ctrl+T`, and `⌘H`/`⌘Q` on macOS); AGENTS.md has the full list.
- Keep "Made with ❤️ by Krishna Upadhyay" in the status bar.

## Shipping a user-facing change

1. **Walkthrough:** add a step to `src/components/walkthroughSteps.ts`, or edit the
   step for the area you changed, and set its `since` to the highest one plus one.
   Returning visitors then see it in the "What's new" tour; `news` holds a shorter
   text for that tour. Point a step at something that's always on screen, such as a
   menu's button rather than an item inside it.
2. **Release notes:** add a line to `docs/release_notes.rst`.
3. **User guide:** update the page in `docs/` that covers the feature.

## Pull requests

Branch from `main` and open a pull request. Commit messages follow
[Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`,
`docs:`, `chore:`. In the pull request, say what you changed and how you checked it.

## User guide

The guide in `docs/` uses [qiskit-sphinx-theme](https://github.com/Qiskit/qiskit_sphinx_theme)
and follows the Qiskit Ecosystem layout: Getting Started, Tutorials, How-to Guides,
Explanations and Release Notes. It describes using the app, so there's no API
reference.

```sh
pip install -r docs/requirements.txt
sphinx-build -W -b html docs docs/_build/html
```

Pushes to `main` that change `docs/` publish it to
[GitHub Pages](https://kriss-u.github.io/QisPlay/). Pull requests only build it, and
any warning fails the check.

## Qiskit wheels

Neither qiskit nor qiskit-aer publishes a wheel for the browser, so `build-wasm/`
builds them from the PyPI source with our patches. The wheels are committed in
`public/wheels/` because Cloudflare Pages can't build them. Rebuild only when you bump
a version:

```sh
npm run build:wasm   # about 15 minutes
```

This needs Python 3.14, rustup, cmake and several GB of disk.
[build-wasm/README.md](build-wasm/README.md) explains the patches and how to change
one. A Pyodide upgrade has to change the version in `package.json`, `PACKAGE_CDN` in
`src/python/pyodide.worker.ts` and `build-wasm/build.sh` together; `npm run dev` and
`npm run build` fail if they disagree.

## Deploying

The site is static and runs on Cloudflare Pages:

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Node version | from `.node-version` |

- `public/_headers` must stay. Its cross-origin isolation headers (COOP/COEP) let the
  Stop button interrupt Python. As a result, anything loaded from another origin must
  send CORS headers.
- Environment variables (see `.env.example`):
  - `SITE_URL`: the canonical origin, used for meta tags and the sitemap.
  - `VITE_GA_ID`: the Google Analytics 4 ID. Leave it unset to turn analytics off.
  - `VITE_TEMPLATES_REPO`: where templates come from (`kriss-u/qisplay-templates` by default).
- The build injects the SEO tags and writes `sitemap.xml` and `robots.txt`
  (`vite-seo.ts`; the text comes from `src/app/brand.ts`). The share image is
  `public/og-image.png`. To regenerate it from `scripts/og-image.svg`, run
  `rsvg-convert -w 1200 -h 630 scripts/og-image.svg -o public/og-image.png`.

## License

By contributing, you agree that your contributions are licensed under the
[MIT License](LICENSE).
