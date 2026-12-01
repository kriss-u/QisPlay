###############
Getting started
###############

Open https://qisplay.nepcodex.com. The first visit offers a short walkthrough of the
screen; you can replay it any time with **Start walkthrough** in the command palette.

The screen
==========

- **Explorer** (left): the files and folders of the current project. :kbd:`Ctrl+B`
  shows or hides it.
- **Editor** (middle): open files appear as tabs, and every edit saves itself.
- **Output panel** (right, or below on small screens): **Output** for the last run,
  **Console** for interactive Python and **Figures** for plots. :kbd:`Ctrl+J` shows or
  hides it.
- **Header**: Run, Stop, the Debug menu (when QisDebug is added), Format, Packages, the
  project menu and settings.

On phones the explorer becomes a drawer behind the ☰ button, and the editor and output
stack vertically with a draggable divider.

Your first run
==============

1. Open ``main.py`` in the explorer, or create a file with :kbd:`Alt+N`.
2. Write some Python.
3. Press **Run** (or :kbd:`Ctrl+Enter`, or :kbd:`F5`).

Python starts in the background when the page loads, so the very first run may wait a
few seconds while it gets ready.

Where your work is kept
=======================

Projects are saved in your browser's storage (IndexedDB), on this computer only.
Browsers can clear that storage, and Safari does so after seven days without a visit,
so keep a copy: the **Download .zip** button in the top bar saves the whole project.
See :doc:`how_to/projects`.
