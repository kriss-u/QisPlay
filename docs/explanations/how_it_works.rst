#################
How QisPlay works
#################

Python in the browser
=====================

Most online Python tools send your code to a server, run it there and send back the
output. QisPlay doesn't. When you open the page, the browser downloads a complete
Python 3.14 together with Qiskit, Qiskit Aer, numpy, scipy and matplotlib, and runs
them in a background thread of the tab. Your code never leaves your computer.

That has a few consequences:

- **The first load takes a moment**, while Python and the packages download. After
  that the browser caches them.
- **It works without an account**, and there's nothing to sign up for or pay for.
- **Speed depends on your computer**, not on a shared server.
- **Some things a desktop Python can do aren't possible** inside a browser tab. See
  :doc:`limitations`.

Qiskit and Qiskit Aer are the regular packages, built for this environment. The same
code runs unchanged on a desktop Python with the same package versions; the Packages
panel can write a ``requirements.txt`` that pins them.

Where your files live
=====================

Projects are stored in the browser's own database (IndexedDB) for this site, on this
computer. Nothing is uploaded. This also means:

- Clearing the site's data in your browser deletes your projects.
- Safari deletes a site's data after seven days without a visit.
- Another browser or computer doesn't see your projects.

Download a ``.zip`` to keep a copy or move a project. Inside the zip,
``.qisplay/project.json`` records the project's name and, for projects made from a
template, which template and version it came from.

Templates
=========

Templates come from the public
`qisplay-templates <https://github.com/kriss-u/qisplay-templates>`_ repository on
GitHub, fetched through a CDN. A project made from a template is an ordinary copy:
later template updates are offered as a fresh copy and never merged into your edits.

Running code
============

Each **Run** writes the project's files into Python's file system, runs the open file
as ``__main__`` in a fresh namespace, and copies any files the script wrote back into
the project. The **Console** keeps one namespace until you restart it, so it's the
place to explore results interactively.

**Stop** interrupts the running code. In a browser that doesn't allow this, Stop
restarts Python instead.
