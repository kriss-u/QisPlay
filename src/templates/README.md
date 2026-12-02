# templates

## Overview

Client for the public `kriss-u/qisplay-templates` catalog, read through
jsDelivr. Provides catalog loading, project creation from a template, and update
detection.

## Interface

- `catalog.ts`: `TemplateCollection`, `TemplateInfo`, `Catalog`,
  `setOverrideRef(ref)` (for `?templates=<ref>` previews),
  `loadCatalog(force?)`, `createFromTemplate(catalog, template)`,
  `availableUpdate(catalog, origin)`.
- `useCatalog.ts`: `useCatalog(enabled)` hook, `CatalogState`.

## Invariants

- `index.json` is fetched from `cdn.jsdelivr.net/gh/...@latest`; the
  `x-jsd-version` header names the tag used to fetch the files. Do not use the
  jsDelivr data API (it fails for kriss-u repos).
- Projects from a template carry `Project.template` (`{ id, version, ref }`); a
  higher catalog `version` yields an update notice, and an update is always a
  fresh copy, never a merge.
- jsDelivr caches `@latest` for up to 12 hours; the templates repo's release
  workflow purges it. The last catalog is cached in IndexedDB settings for
  offline use.
- `?collection=<id>` filters the gallery, `?template=<id>` highlights one, and
  `?templates=<sha|branch>` previews that ref for the tab's session. The app
  removes them from the address bar once read.
- Cross-origin fetches must be CORS/CORP-friendly (cross-origin isolation).

## Side Effects

- Network requests to jsDelivr; module-level catalog cache.
- `createFromTemplate` writes a new project into IndexedDB via
  [workspace](../workspace/README.md).

## Verification

- Run: `npx tsc -b` (typecheck) and `npm run lint` (oxlint, ~6 known benign
  warnings). There is no unit test suite; verify behaviour in headless Chromium
  per the repo AGENTS.md.
