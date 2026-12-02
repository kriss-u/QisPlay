# QisPlay

[![Qiskit Ecosystem](https://qisk.it/e-338806b7)](https://qisk.it/e)

QisPlay is a Python and Qiskit playground that runs in your browser. Open
**[qisplay.nepcodex.com](https://qisplay.nepcodex.com)** and write quantum
circuits right away. There's nothing to install and no account to create, and
your code never leaves your computer: Python, Qiskit and Qiskit Aer run inside
the browser tab, and your projects are saved in the browser's own storage.

**Documentation:**
[kriss-u.github.io/QisPlay](https://kriss-u.github.io/QisPlay/)

## Features

- **An editor that feels like VS Code:** the same colors, shortcuts and command
  palette, plus autocompletion that adds the import for you (type `plot_` and
  pick `plot_histogram`).
- **Run and explore:** run a file and see its output, plots in a Figures tab,
  and a Python console that keeps its variables. Files your script writes show
  up in the project.
- **Projects:** folders, `.zip` download and upload, and starter templates such
  as course labs.
- **Packages:** numpy, scipy, matplotlib, Qiskit, Qiskit Aer and
  qiskit-ibm-runtime (fake backends and local primitives) are there from the
  start. You can add more from the Packages panel: qiskit-algorithms,
  qiskit-qasm3-import, pandas, sympy, the Black formatter and icecream. The panel can also save a
  `requirements.txt` for running the project on your own machine.
- **[QisDebug](https://github.com/kriss-u/QisDebug):** finds bugs in your
  circuits. Add it and a Debug menu appears next to Run; its commands also work
  in the console.
- **Works on phones and tablets.**

QisPlay can't reach IBM Quantum hardware, because IBM's cloud services don't
accept requests from web pages. Other limits are listed in the
[documentation](https://kriss-u.github.io/QisPlay/explanations/limitations.html).

## Running it locally

You need Node.js (the current LTS).

```sh
npm install
npm run dev     # http://localhost:5173
```

[CONTRIBUTING.md](CONTRIBUTING.md) covers how the app is put together, how to
check a change, and how to build and deploy it.

## Credits

- File icons:
  [Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme)
  (MIT).
- Editor colors are modeled on VS Code's Dark+ and Light+ themes.
- Python runs on [Pyodide](https://pyodide.org).

QisPlay is MIT licensed. Made with ❤️ by Krishna Upadhyay.
