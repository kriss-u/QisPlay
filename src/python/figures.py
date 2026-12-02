# matplotlib backend for QisPlay, written to /opt/qisplay/_figures.py and chosen
# with MPLBACKEND=module://_figures. It draws like Agg; plt.show() sends the open
# figures to the Figures tab (the runner also sends any left when code finishes).
from matplotlib.backends.backend_agg import FigureCanvasAgg as FigureCanvas  # noqa: F401


def show(*args, **kwargs):
    import _runner

    _runner._flush_figures()
