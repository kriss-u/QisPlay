############
Running code
############

Running a file
==============

**Run** executes the open ``.py`` file as ``__main__``, with the project folder as the
working directory, so the other files in the project can be imported and opened.
Each run starts with a fresh namespace.

- **Output** shows what the script prints, and tracebacks point at your own files.
- **Files the script writes** are saved back into the project and appear in the
  explorer.
- **Plots** drawn with matplotlib (including Qiskit's ``plot_histogram``,
  ``circuit.draw("mpl")`` and friends) go to the **Figures** tab. Each figure has a PNG
  download button.
- **Stop** (:kbd:`Shift+F5`) interrupts a running script.

The console
===========

The **Console** tab is an interactive Python prompt. Unlike a run, its namespace is
kept between lines, so variables you define stay available. It supports multi-line
input, history (:kbd:`↑` / :kbd:`↓`) and **Restart**.

In the editor, :kbd:`Shift+Enter` sends the selection, or the current line, to the
console, as in VS Code.

The console also runs QisDebug's command line, for example ``qisdebug run main.py``.
See :doc:`qisdebug`.

Autocompletion and auto-imports
===============================

The editor completes names as you type. Some suggestions also add the import you need
when you pick them:

- **Library names**: typing ``plot_`` offers
  ``from qiskit.visualization import plot_histogram``.
- **Your own files**: functions and classes defined in other files of the project.
- **Common aliases**: ``np``, ``plt``, ``rx`` and ``mpl``.
- **Standard modules** such as ``math`` and ``json``.

Formatting
==========

After you add **Black** in the Packages panel, **Format document** formats the open
file: :kbd:`Shift+Alt+F` (:kbd:`⌃⇧F` on macOS), the editor's right-click menu, the
header button or the command palette. Settings can also format on save or on run, and
set the line length.

Windows opened by Python
========================

Code that opens a window with pywebview's API (``webview.create_window`` and
``webview.start``) shows the page in a dialog. Its JavaScript can keep calling the
Python ``js_api`` object after the script ends. QisDebug's window opens this way.
