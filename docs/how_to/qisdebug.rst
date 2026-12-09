########
QisDebug
########

`QisDebug <https://github.com/kriss-u/QisDebug>`_ finds bugs in quantum circuits.
Add **qisdebug** in the Packages panel to use it.

From a script
=============

.. code-block:: python

   import qisdebug

   qisdebug.start(view="gui")
   # ... build and run circuits ...

When the script finishes, QisDebug prints its findings and opens its window.

The Debug menu
==============

With QisDebug added, a **Debug** menu appears next to Run (on a phone, its items
are in the ⋮ menu). Each item types a
``qisdebug`` command into the console for the open file, so you can see what ran and
type it yourself next time. The same actions are in the command palette, named
**QisDebug: …**.

.. list-table::
   :header-rows: 1

   * - Menu item
     - Console command
   * - Debug in window
     - ``qisdebug run --gui main.py``
   * - Debug, findings only
     - ``qisdebug run main.py``
   * - Save run as baseline
     - ``qisdebug run --save-baseline main.py``
   * - Compare with baseline
     - ``qisdebug run --gui --baseline main.py``
   * - Open latest run
     - ``qisdebug show --gui``
   * - List runs
     - ``qisdebug runs``

In the window, use the compare button in the circuit pane to inspect two
recorded circuits side by side. The source pane marks measurement instructions,
so you can see where they occur in your code.

From the console
================

You can type ``qisdebug`` commands in the console, for example
``qisdebug run --gui main.py`` or ``qisdebug runs``. A ``!`` in front
(``!qisdebug runs``) works too, as in Jupyter. A bare ``qisdebug`` on its own is
Python and shows the module; type ``!qisdebug`` for the command's help.
