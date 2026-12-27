tool: notebook-studio
classification: utility
subject: Study & Teaching
route: /utilities/notebook-studio
maturity: unassessed
review_status: reviewed

# Notebook Studio

## Competitive review (2026-12-11)

Notebook Studio is a flagship browser-local computational application. This review prioritizes capabilities that support learning, reproducibility, and direct use of Lycium's scientific tools. It does not claim feature parity with hosted notebook platforms.

| Reference | Relevant strengths | Notebook Studio gap or decision |
| --- | --- | --- |
| [Jupyter Notebook](https://jupyter-notebook.readthedocs.io/en/stable/) | `.ipynb` document contract, code/Markdown/raw cells, execution counters, multiple outputs, and familiar run shortcuts. | Lycium now reads and writes nbformat v4, but does not implement every kernel protocol, magic, widget, or MIME renderer. |
| [JupyterLab](https://jupyterlab.readthedocs.io/en/stable/) | Full-screen workspace, tabs, file browser, command toolbar, kernel status, and file-oriented project workflow. | Lycium provides a smaller educational workspace; it has no terminals, extensions marketplace, collaborative editing, or general multi-document desktop. |
| [JupyterLite](https://jupyterlite.readthedocs.io/en/stable/) | Static hosting, browser kernels, and local browser storage offer a close architectural match. | Evaluated as a complete sub-application. Its JupyterLab-scale UI and same-origin browser storage make it a poor fit for a compact, Lycium-styled workspace and sandbox boundary. Its runtime approach informed the browser-kernel investigation. |
| [Google Colab](https://colab.research.google.com/notebooks/basic_features_overview.ipynb) | Guided first-run experience, cell keyboard shortcuts, notebook sharing, and common scientific workflows. | Hosted runtimes, Drive integration, and accelerator access are intentionally out of scope for local-first Lycium notebooks. |
| [Deepnote](https://deepnote.com/docs/notebooks) | Notebook blocks, project files, readable analysis flow, and data-oriented authoring. | Lycium supports local project data files and structured output; it has no collaboration, cloud data connectors, or SQL cell orchestration here. |
| [Observable](https://observablehq.com/documentation/) | Prose and computation form a readable explanatory narrative, with strong interactive visualization patterns. | Notebook Studio retains sequential Jupyter-style state; it does not implement Observable's reactive dependency graph. |
| [Kaggle Notebooks](https://www.kaggle.com/docs/notebooks) | Notebook workflow paired with curated datasets and reproducible project context. | Lycium has browser-local project files but no hosted dataset catalog, GPU, or remote container runtime. |
| [marimo](https://docs.marimo.io/) | Reactive Python documents and reproducible source files are useful references for educational reproducibility. | Marimo's reactive semantics differ from Jupyter's ordered mutable kernel; Lycium intentionally prioritizes `.ipynb` interoperability. |
| [Pyodide](https://pyodide.org/en/stable/) | WebAssembly CPython, browser execution, and a curated package repository support a no-backend Python kernel. | Native extensions, arbitrary system access, arbitrary PyPI sources, long-running jobs, and large memory workloads remain unsupported. The selected runtime is pinned and lazy-loaded. |
| [CodeMirror 6](https://codemirror.net/) | Modular editor extensions for Python/JavaScript/Markdown, history, search, syntax, indentation, and keyboard maps. | Lycium uses the editor directly; language-server completions and shared editor infrastructure are not available. |

## Current implementation

- Python is the default and executes through a persistent Pyodide runtime in a dedicated Web Worker nested inside one opaque-origin sandboxed iframe per active notebook. JavaScript remains available for legacy notebooks and smaller examples. Replacing the frame terminates an unresponsive worker without blocking Lycium's UI.
- The runtime is lazy: visiting Notebook Studio does not download Python. It loads from the pinned Pyodide CDN on first execution. A per-cell timeout replaces the sandbox frame and reports that in-memory kernel state was cleared.
- The frame CSP permits runtime/package downloads only from the pinned jsDelivr origin. It has no same-origin privilege, no parent DOM access, and no access to Lycium authentication or browser storage. Notebook outputs are sanitized before rendering in the Lycium page.
- Curated Pyodide packages exposed in the UI: NumPy, pandas, Matplotlib, SciPy, SymPy, scikit-learn, seaborn, NetworkX, and Pillow. Desktop and mobile Chromium verified all seven starter notebooks; the core workflow covered NumPy, pandas, Matplotlib, CSV upload, a rendered plot, and tabular output. The other packages remain available through Pyodide's package loader but have not yet had individual compatibility checks. Cold-load time and Safari/Firefox compatibility remain unmeasured.
- CodeMirror 6 provides syntax highlighting, line numbers, indentation, bracket matching, history, search, and execution shortcuts. Markdown uses sanitized rendering with KaTeX math. Structured notebook outputs include streams, errors, MIME bundles, dataframes, images, and safe fallback preservation for unknown output types.
- Documents and project data files are stored in IndexedDB, autosaved locally, imported/exported as `.ipynb`, and migrated from the previous Lycium notebook JSON. Import never executes code. Kernel memory is separate and is not saved with the notebook.
- The full-bleed editor retains Lycium's shared topbar and workspace header. It includes notebook tabs, saved notebooks/folders, project data files, a keyboard-resizable explorer, starter notebooks, cell editing/reordering, output controls, save status, and kernel selection.

## Evidence-based assessment

The prior implementation was a single-notebook JavaScript textarea demo and did not meet a credible computational-notebook threshold. This pass establishes the essential local workflow: persistent Python state across cells, Python/JavaScript selection, Jupyter document interoperability, Markdown/math, rich outputs, local data files, and interrupt-by-sandbox-restart. Desktop Chromium verified Python execution, NumPy/pandas/Matplotlib, CSV project files, rendered KaTeX, persistence after reload, an nbformat v4 export/import round-trip, Python error display, and recovery after interrupting an infinite loop. All seven starter notebooks and the full-bleed layout were verified on desktop and mobile Chromium.

Known V1 limits: arbitrary PyPI packages, Jupyter magics, widgets, interactive plotting, notebook collaboration, remote kernels, variables inspector, GPU/native extensions, and JupyterLab extension compatibility are not implemented. The JavaScript kernel is a compatibility path, not a full ECMAScript/Jupyter kernel protocol. Executions that exceed 30 seconds are terminated by replacing the sandbox; variables and imports are lost. Browser storage can be cleared by users or evicted by the browser, so `.ipynb` export remains the portable backup.

## External references

- [Jupyter Notebook documentation](https://jupyter-notebook.readthedocs.io/en/stable/) — product and document-format reference; reviewed 2026-12-11.
- [JupyterLite documentation](https://jupyterlite.readthedocs.io/en/stable/) — browser-kernel and static-hosting implementation reference; reviewed 2026-12-11.
- [Pyodide documentation](https://pyodide.org/en/stable/) — browser Python runtime and package-loading reference; reviewed 2026-12-11.
- [CodeMirror 6 documentation](https://codemirror.net/docs/) — editor implementation reference; reviewed 2026-12-11.
- [JupyterLab](https://jupyterlab.readthedocs.io/en/stable/) — workspace/panel interaction reference; existing capability comparison above.
- [Google Colab](https://colab.research.google.com/notebooks/basic_features_overview.ipynb) — notebook workflow and keyboard actions; existing capability comparison above.
- [Deepnote](https://deepnote.com/docs/notebooks) — notebook blocks, project files and authoring workflow; existing capability comparison above.
- [Observable](https://observablehq.com/documentation/) — interactive analytical narrative reference; existing capability comparison above.
- [Kaggle Notebooks](https://www.kaggle.com/docs/notebooks) — notebook dataset context and reproducibility; existing capability comparison above.


## 2026-12-17 portfolio consolidation

Added Python variable inspection and sortable/filterable dataframe previews using the existing kernel. JavaScript variable inspection remains unsupported.

### Dec 27, 2026 — safe structural undo
- Source audit found structural undo popped snapshots without notebook identity checks, and restored the whole snapshot over later unrelated source/title/metadata edits. Undo now selects the active document's own history and restores its previous cell ordering/deletions while preserving newer content and document metadata. No-op structural actions no longer consume history. Creating a notebook flushes dirty previous work before opening the new one.
- Existing Jupyter Notebook/JupyterLab/Colab and other references above establish document and cell editing workflow; prior reviewed browser kernel, CodeMirror, and nbformat infrastructure remain unchanged. No new code dependency or external file transfer, and no score changes.
- Model tests in `dec27-notebook.test.ts`; integrated standalone regression in `dec27-studios.spec.ts` checks cross-document isolation and preservation of content after structural undo. Actual runtime execution outside this change scope; integrated browser verification pending. Next: recoverable per-document undo history across reload and better autosave recovery.
