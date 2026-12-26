#############
Release notes
#############

QisPlay is a website, so there are no versions to install: the site always runs the
latest release. These notes list the changes users see.

December 2026
=============

- **Qiskit 2.6.3**, a bug-fix release.
- **QisDebug 1.8.1** also checks Estimator values, conditions on classical bits
  nothing has written yet, circuits saved as QPY or OpenQASM 3, and circuits you
  transpile but never run. Parameter sweeps that bind values after transpiling are
  checked too.
- **QisDebug 1.7.1**: the QisDebug window fits phones and tablets.
- **Phones and tablets**: the top bar fits the screen again. On phones the QisDebug
  actions are in the ⋮ menu, and narrower screens show icons without labels.
  Notifications use the full width of a phone screen instead of a thin column.
- **QisDebug 1.7.0** finds more mistakes: classical bits nothing measures into,
  measurements left in a circuit passed to an Estimator, noise on gates that never
  run, ``ctrl_state`` read the wrong way, counts keys no outcome can have, lost
  Pauli phases and your own gates named like standard ones.
- **QisDebug 1.6.0** adds side-by-side circuit comparisons and marks
  measurements in the source pane.
- **Faster start**: Python is ready to run about 2.5 seconds sooner, and the first
  run no longer waits for Qiskit to import.
- **qiskit-ibm-runtime** is added for new visitors from the start.
- **Optional packages install faster** and from fixed versions, so a new release
  elsewhere can't break them.
- **QisDebug 1.4.0**: expectations and ``qisdebug show --at`` can name a function
  (``main.py:prepare``) as well as a line.

November 2026
=============

- **Qiskit 2.6.2** and **Qiskit Aer 0.18.4**, and a newer matplotlib.
- **QisDebug 1.3.0**, which reports findings, such as a ``compose()`` result you never
  used, with the line that caused it.
- **Debug menu** next to Run, with QisDebug's actions for the open file: debug in the
  window, findings only, save or compare a baseline, open the latest run and list
  runs. The same actions are in the command palette.
- **QisDebug commands in the console**: ``qisdebug run main.py``,
  ``qisdebug show --gui`` and the rest.
- **requirements.txt update**: when your packages change, the notice offers an
  **Update** button.
- qiskit-ibm-runtime installs again after a dependency conflict.
- QisDebug's copy buttons work in its window.

October 2026
============

- **Packages panel**: choose optional packages (pandas, sympy, qiskit-algorithms,
  qiskit-ibm-runtime, qiskit-qasm3-import, QisDebug, Black and icecream), and save
  ``requirements.txt`` or ``environment.yaml``.
- **Format document** with Black, plus format on save or run.
- **Undo and redo**, **new file** and **new folder** shortcuts.
- **qiskit-ibm-runtime**: fake backends and local primitives.
- **Templates**: start a project from a course lab or other starter.
- **What's new** tour for returning visitors.
- **QisDebug** support, with its window.
- **Explorer**: drag and drop to move or copy, and a right-click menu.
- **Walkthrough** for first-time visitors.
- **Autocompletion and auto-imports**.
- **Phones and tablets**: responsive layout.
- **First release**: editor, console, figures, projects and ``.zip`` archives.
