###########
Limitations
###########

Python in QisPlay runs inside a browser tab, which brings a few limits:

- **Packages**: only the included and optional packages can be imported; ``pip``
  isn't available.
- **input()** is disabled.
- **Threads and processes** can't be started. Qiskit and Qiskit Aer are set up to
  work without them, so simulations run on a single core.
- **Memory**: a tab has less memory than a desktop Python. Statevector simulations of
  many qubits may not fit; the ``matrix_product_state`` method of ``AerSimulator``
  handles larger circuits with little entanglement.
- **Network**: code can only reach web services that allow requests from web pages.
  IBM Quantum's cloud services don't, so real hardware can't be used (see
  :doc:`/how_to/packages`).
- **Storage**: projects live in this browser only. Download a ``.zip`` to keep a copy.
