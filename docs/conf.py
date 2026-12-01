# Sphinx configuration for the QisPlay user guide.
#
# Build:  pip install -r docs/requirements.txt
#         sphinx-build -W -b html docs docs/_build/html

project = "QisPlay"
author = "Krishna Upadhyay"
copyright = "2026, Krishna Upadhyay"
language = "en"

extensions = ["qiskit_sphinx_theme"]
source_suffix = {".rst": "restructuredtext"}
exclude_patterns = ["_build", "browser-checks.md", "designs"]

html_theme = "qiskit-ecosystem"
html_title = "QisPlay"
html_baseurl = "https://kriss-u.github.io/QisPlay/"
html_static_path = ["_static"]
html_theme_options = {
    "sidebar_qiskit_ecosystem_member": True,
    "source_repository": "https://github.com/kriss-u/QisPlay/",
    "source_branch": "main",
    "source_directory": "docs/",
}
