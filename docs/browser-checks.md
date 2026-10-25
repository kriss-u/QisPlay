# Browser checks

Run before each lab goes live. Mark each cell Pass, Fail or Not run. Chromium and the Firefox and WebKit builds of Playwright can run most rows; the rows marked "real" need a real browser. Design: [qisplay-environment-link-storage.md](./designs/qisplay-environment-link-storage.md).

| Check | Chromium | Firefox | Safari |
| --- | --- | --- | --- |
| Status bar item is visible, with the same dialog text, whatever `persist()` returns | Pass (headless) | Not run | Not run |
| The dialog shows the denied or granted line only for those permission states | Pass (headless, faked) | Not run (real: deny the prompt) | Not run (real) |
| Ask the browser again: result lines, and the settings hint only when denied | Pass (headless, faked) | Not run (real: does it prompt again?) | Not run (real) |
| Top-bar Download .zip downloads the same .zip as the Project menu | Pass (headless) | Not run | Not run (real, including iOS Safari download behavior) |
| Header at 390 px: no horizontal scroll, Run and Stop visible, zip item in the More menu | Pass (headless) | Not run | Not run |
| Template link opens the gallery with the template highlighted and creates nothing | Pass (headless) | Not run | Not run |
| Cold start in an empty profile: zero requests to PyPI, the starter circuit runs | Pass (headless) | Not run | Not run |
| A wheel fails to download: retried, then a message naming the file; an unreadable or empty manifest is fatal | Pass (headless, faked) | Not run | Not run |
| Stop button works (cross-origin isolation) | Not run | Not run | Not run (real) |
| Open a project from a .zip | Not run | Not run | Not run |
