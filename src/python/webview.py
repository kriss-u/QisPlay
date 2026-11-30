# Stand-in for pywebview, installed as the `webview` module.
#
# create_window() + start() send the page to the UI, which shows it in a dialog.
# The page's `window.pywebview.api.<method>()` calls come back through _call.
# start() doesn't block (there's no GUI loop to run), so the page's calls are
# answered once the script has finished; the window's js_api stays alive until
# the dialog is closed. url= works for a page on the local filesystem (as
# qisdebug's window uses): it is turned into one self-contained HTML string,
# see _page_from_file.
import json
import os
import re

windows = []
_sink = None  # fn(id, title, html, width, height, methods), set by the worker
_open = {}  # id -> Window, until the UI closes it
_next_id = 0


class Window:
    def __init__(self, title, html, js_api, width, height):
        global _next_id
        _next_id += 1
        self.uid = _next_id
        self.title = title
        self.html = html
        self.js_api = js_api
        self.width = width
        self.height = height
        self._shown = False

    def _methods(self):
        api = self.js_api
        if api is None:
            return []
        return [n for n in dir(api) if not n.startswith("_") and callable(getattr(api, n, None))]

    def destroy(self):
        _open.pop(self.uid, None)
        if self in windows:
            windows.remove(self)


def create_window(title, url=None, html=None, js_api=None, width=800, height=600, **_ignored):
    if html is None:
        if url is None:
            raise ValueError("create_window() needs url= or html=")
        html = _page_from_file(str(url))
    window = Window(title, html, js_api, width, height)
    windows.append(window)
    return window


def start(func=None, args=None, **_ignored):
    for window in windows:
        if window._shown:
            continue
        window._shown = True
        _open[window.uid] = window
        if _sink is not None:
            _sink(window.uid, window.title, window.html, window.width, window.height, window._methods())
    if func is not None:
        func(*(args if isinstance(args, (list, tuple)) else () if args is None else (args,)))


def _set_sink(fn):
    global _sink
    _sink = fn


def _call(uid, method, args_json):
    """Run a page's api call; returns JSON {"result": …} or {"error": "…"}."""
    window = _open.get(uid)
    if window is None or method not in window._methods():
        return json.dumps({"error": f"{method}() is not available"})
    try:
        result = getattr(window.js_api, method)(*json.loads(args_json))
        return json.dumps({"result": result}, default=str)
    except Exception as exc:  # reported to the page as a rejected promise
        return json.dumps({"error": f"{type(exc).__name__}: {exc}"})


def _close(uid):
    window = _open.get(uid)
    if window is not None:
        window.destroy()


# --- url= pages ---------------------------------------------------------------
# The dialog shows the page in a sandboxed srcdoc frame, which has no URL that
# relative links could resolve against. So stylesheets and classic scripts are
# inlined, and ES modules are rewritten to import each other by bare names
# ("qisplay-page/<path>") that an import map, built in the page, points at blob
# URLs of their sources.

_PAGE_PREFIX = "qisplay-page/"
_ATTR = r"""\b{}\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))"""
_IMPORT = re.compile(r"""(\bfrom\s*|\bimport\s*\(?\s*)(["'])([^"'\n]+)\2""")


def _attr(tag, name):
    m = re.search(_ATTR.format(name), tag, re.I)
    return next((g for g in m.groups() if g is not None), None) if m else None


def _is_local(ref):
    return ref and not re.match(r"^(?:[a-z][a-z0-9+.-]*:|//|#)", ref, re.I)


def _local_path(url):
    if url.startswith("file://"):
        from urllib.parse import unquote, urlparse

        url = unquote(urlparse(url).path)
    if re.match(r"^[a-z][a-z0-9+.-]*://", url, re.I):
        raise NotImplementedError(f"Only local pages can be shown here, not {url}")
    return os.path.abspath(url)


def _read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def _script_json(value):
    """JSON safe to put inside <script>."""
    return json.dumps(value).replace("<", "\\u003c")


def _page_from_file(url):
    """The local page at `url` as one HTML string that works in a srcdoc frame."""
    path = _local_path(url)
    root = os.path.dirname(path)
    html = _read(path)

    def resolve(ref, base_dir):
        return os.path.normpath(os.path.join(base_dir, ref.split("?")[0].split("#")[0]))

    def stylesheet(m):
        tag = m.group(0)
        href = _attr(tag, "href")
        if not re.search(r"\brel\s*=\s*[\"']?stylesheet", tag, re.I) or not _is_local(href):
            return tag
        return f"<style>\n{_read(resolve(href, root))}\n</style>"

    html = re.sub(r"<link\b[^>]*>", stylesheet, html, flags=re.I)

    # The page's own import map: bare names -> files.
    bare = {}

    def importmap(m):
        for name, target in json.loads(m.group(1)).get("imports", {}).items():
            if _is_local(target):
                bare[name] = resolve(target, root)
        return "<!--qisplay-importmap-->"

    html = re.sub(
        r"""<script\b[^>]*\btype\s*=\s*["']?importmap["']?[^>]*>(.*?)</script>""",
        importmap,
        html,
        flags=re.I | re.S,
    )

    modules = {}  # absolute path -> rewritten source

    def key(file):
        return _PAGE_PREFIX + os.path.relpath(file, root).replace(os.sep, "/")

    def rewrite(source, base_dir):
        """`source` with its imports of local files renamed to their bare names."""

        def specifier(m):
            ref = m.group(3)
            if ref in bare:
                target = bare[ref]
            elif ref.startswith(("./", "../")):
                target = resolve(ref, base_dir)
            elif ref.startswith("/") and not ref.startswith("//"):
                target = resolve(ref[1:], root)
            else:
                return m.group(0)
            if not os.path.isfile(target):
                return m.group(0)
            load_module(target)
            return f"{m.group(1)}{m.group(2)}{key(target)}{m.group(2)}"

        return _IMPORT.sub(specifier, source)

    def load_module(file):
        if file not in modules:
            modules[file] = ""  # marks it as loading, in case of an import cycle
            modules[file] = rewrite(_read(file), os.path.dirname(file))

    def script(m):
        tag, body = m.group(1), m.group(2)
        src = _attr(tag, "src")
        kind = (_attr(tag, "type") or "").lower()
        if kind == "module":
            if _is_local(src):
                file = resolve(src, root)
                load_module(file)
                return f'<script type="module">import "{key(file)}";</script>'
            if not src:
                return f'<script type="module">{rewrite(body, root)}</script>'
            return m.group(0)
        if _is_local(src):
            return f"<script>\n{_read(resolve(src, root))}\n</script>"
        return m.group(0)

    html = re.sub(r"<script\b([^>]*)>(.*?)</script>", script, html, flags=re.I | re.S)

    if modules:
        sources = {key(f): src for f, src in modules.items()}
        imports = {name: key(f) for name, f in bare.items() if f in modules}
        loader = (
            "<script>(() => {\n"
            f"  const files = {_script_json(sources)};\n"
            "  const imports = {};\n"
            "  for (const [name, src] of Object.entries(files))\n"
            '    imports[name] = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));\n'
            f"  for (const [name, target] of Object.entries({_script_json(imports)})) imports[name] = imports[target];\n"
            '  const map = document.createElement("script");\n'
            '  map.type = "importmap";\n'
            "  map.textContent = JSON.stringify({ imports });\n"
            "  document.currentScript.after(map);\n"
            "})();</script>"
        )
        if "<!--qisplay-importmap-->" in html:
            html = html.replace("<!--qisplay-importmap-->", loader, 1)
        else:
            head = re.search(r"<head\b[^>]*>", html, re.I)
            at = head.end() if head else 0
            html = html[:at] + loader + html[at:]
    return html.replace("<!--qisplay-importmap-->", "")
