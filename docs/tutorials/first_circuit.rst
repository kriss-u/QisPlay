################################
Your first circuit: a Bell state
################################

In this tutorial you build a two-qubit entangled state, simulate it, plot the results
and explore it in the console. It takes about ten minutes.

1. Create a project
===================

Open the project menu in the header and choose **New project…**. Name it
``bell``. The project starts with a ``main.py`` file open in the editor.

2. Build the circuit
====================

Replace the contents of ``main.py`` with:

.. code-block:: python

   from qiskit import QuantumCircuit

   qc = QuantumCircuit(2)
   qc.h(0)       # put qubit 0 in superposition
   qc.cx(0, 1)   # entangle qubit 1 with qubit 0
   qc.measure_all()

   print(qc.draw())

Press **Run** (:kbd:`Ctrl+Enter`). The **Output** tab shows the circuit as text.

.. tip::

   You don't have to type every import. Start typing ``QuantumCirc`` in an empty file
   and pick the suggestion: the editor adds ``from qiskit import QuantumCircuit`` for
   you.

3. Simulate it
==============

Add these lines at the end of the file and run it again:

.. code-block:: python

   from qiskit_aer import AerSimulator
   from qiskit.visualization import plot_histogram

   counts = AerSimulator().run(qc, shots=1000).result().get_counts()
   print(counts)
   plot_histogram(counts)

The output shows roughly 500 ``00`` and 500 ``11``, and never ``01`` or ``10``: the two
qubits always agree. QisPlay switches to the **Figures** tab to show the histogram.
Use the download button on the figure to save it as a PNG.

4. Explore in the console
=========================

Open the **Console** tab (:kbd:`Ctrl+\``). Unlike a run, the console keeps its
variables between lines. Try:

.. code-block:: pycon

   >>> from qiskit import QuantumCircuit
   >>> from qiskit.quantum_info import Statevector
   >>> bell = QuantumCircuit(2); bell.h(0); bell.cx(0, 1); sv = Statevector(bell)
   >>> sv

The state has amplitude about 0.707 on ``|00⟩`` and ``|11⟩``. You can also select lines
in the editor and press :kbd:`Shift+Enter` to send them to the console.

5. Save a copy
==============

Your project is already saved in this browser. To keep a copy elsewhere, press
**Download .zip** in the top bar. **Open project from .zip…** in the project menu
brings it back, here or on another computer.

Next steps
==========

- Try ``qc.draw("mpl")`` for a drawn circuit in the **Figures** tab.
- Add **qisdebug** in the Packages panel and check the circuit for bugs:
  :doc:`/how_to/qisdebug`.
- Start from a ready-made lab: :doc:`/how_to/projects`.
