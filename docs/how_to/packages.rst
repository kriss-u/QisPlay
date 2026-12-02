########
Packages
########

Included on startup
===================

- numpy, scipy and matplotlib
- **qiskit** and **qiskit-aer**
- rustworkx, dill, stevedore, pylatexenc and the rest of Qiskit's dependencies

Optional packages
=================

The **Packages** panel adds more. What you add is remembered by the browser and loads
in the background each time QisPlay starts. qiskit-ibm-runtime is added for you on
your first visit; remove it there if you don't need it.

.. list-table::
   :header-rows: 1

   * - Package
     - What it's for
   * - qiskit-algorithms
     - VQE, QAOA, Grover and optimizers.
   * - qiskit-ibm-runtime
     - Fake backends and the Sampler and Estimator primitives.
   * - qiskit-qasm3-import
     - Lets ``qasm3.load`` and ``qasm3.loads`` read OpenQASM 3.
   * - qisdebug
     - Finds circuit bugs. See :doc:`qisdebug`.
   * - pandas
     - Data tables and analysis.
   * - sympy
     - Symbolic math.
   * - black
     - Code formatter, used by **Format document**.
   * - icecream
     - Debug prints: ``ic(x)`` shows the expression and its value.

If a script imports an optional package you haven't added, the output tells you which
one to add.

requirements.txt and environment.yaml
=====================================

The Packages panel can save a ``requirements.txt`` or ``environment.yaml`` into the
project, listing what it uses, so the project also runs with a local Python. When the
packages change later, QisPlay offers to **Update** the file.

IBM Quantum hardware
====================

qiskit-ibm-runtime's fake backends and local primitives work. Real IBM Quantum
hardware does not: IBM's cloud services don't accept requests from web pages, so
``QiskitRuntimeService`` raises an error explaining this. Use a fake backend, such as
``FakeManilaV2``, to try code that targets hardware.
