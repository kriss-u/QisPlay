.. toctree::
   :hidden:

   Documentation Home <self>
   Getting Started <getting_started>
   Tutorials <tutorials/index>
   How-to Guides <how_to/index>
   Explanations <explanations/index>
   Release Notes <release_notes>
   GitHub <https://github.com/kriss-u/QisPlay>
   Open QisPlay <https://qisplay.nepcodex.com>

#######
QisPlay
#######

QisPlay is a Python and Qiskit playground that runs in your browser. Open the
`site <https://qisplay.nepcodex.com>`_ and start writing quantum circuits: there is
nothing to install, no account to create and no server running your code. Python,
Qiskit and Qiskit Aer run on your own computer, inside the browser tab, and your
projects stay in the browser's storage.

.. code-block:: python

   from qiskit import QuantumCircuit
   from qiskit.visualization import plot_histogram
   from qiskit_aer import AerSimulator

   qc = QuantumCircuit(2)
   qc.h(0)
   qc.cx(0, 1)
   qc.measure_all()

   counts = AerSimulator().run(qc, shots=1000).result().get_counts()
   print(counts)
   plot_histogram(counts)

Press :kbd:`Ctrl+Enter` (:kbd:`⌘+Enter` on macOS) to run it. The counts print in the
output panel and the histogram shows up in the **Figures** tab.

Where to go next
================

- :doc:`getting_started`: the screen, your first run and where your work is kept.
- :doc:`tutorials/index`: step-by-step lessons, starting with a Bell state.
- :doc:`how_to/index`: running code, projects, packages, QisDebug and shortcuts.
- :doc:`explanations/index`: how QisPlay works without a server, and its limits.
- :doc:`release_notes`: what changed and when.

What's included
===============

- **Python** with numpy, scipy, matplotlib, **Qiskit** and **Qiskit Aer** ready on
  startup.
- **An editor** that feels like VS Code: its colors, shortcuts, command palette and
  autocompletion with auto-imports.
- **A console** with a persistent namespace, plus a **Figures** tab for plots.
- **Projects** with folders, ``.zip`` export and import, and starter templates.
- **qiskit-ibm-runtime** added from the start, and **optional packages** you can
  add: qiskit-algorithms,
  qiskit-qasm3-import, QisDebug, pandas, sympy, Black and icecream.

QisPlay is open source under the MIT License:
`github.com/kriss-u/QisPlay <https://github.com/kriss-u/QisPlay>`_.
