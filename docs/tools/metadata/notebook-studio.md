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

## Open-Source Implementations — 2026-12-28 depth review

- [JupyterLite Pyodide kernel](https://github.com/jupyterlite/pyodide-kernel), reviewed [02173bc](https://github.com/jupyterlite/pyodide-kernel/tree/02173bc4add58350f43700be10acac6a1983b75b) (manifest 0.10.0-alpha.0, not a proposed stable dependency). [Kernel protocol adapter](https://github.com/jupyterlite/pyodide-kernel/blob/02173bc4add58350f43700be10acac6a1983b75b/packages/pyodide-kernel/src/kernel.ts) implements execute, completion, inspect and completeness requests; [worker](https://github.com/jupyterlite/pyodide-kernel/blob/02173bc4add58350f43700be10acac6a1983b75b/packages/pyodide-kernel/src/worker.ts) owns runtime, filesystem, package manager and execution startup; [Python test suite](https://github.com/jupyterlite/pyodide-kernel/tree/02173bc4add58350f43700be10acac6a1983b75b/jupyterlite_pyodide_kernel/tests) includes Pyodide, piplite, lock and metadata fixtures.
- [Actual BSD-3-Clause license](https://github.com/jupyterlite/pyodide-kernel/blob/02173bc4add58350f43700be10acac6a1983b75b/LICENSE) permits commercial use/modification/redist with notice, terms, disclaimer and non-endorsement conditions. [Package manifest](https://github.com/jupyterlite/pyodide-kernel/blob/02173bc4add58350f43700be10acac6a1983b75b/packages/pyodide-kernel/package.json) depends on JupyterLab coreutils/logconsole, JupyterLite services, coincident and comlink. Dependency and Pyodide package-specific licenses, security and artifact redistribution are **UNVERIFIED** for this candidate; no copying or dependency adoption.
- **Reference only; reject whole-application integration for current scope.** Study request/result correlation, runtime initialization and package failure boundaries; retain Lycium's pinned isolated iframe/worker, validated nbformat conversion and existing CodeMirror editor. Do not relax CSP, opaque-origin isolation, or package allowlist to gain protocol parity. A small reference-led experiment may be warranted for completion and recovery after a reproducible need. Upstream source/test inspection only; no execution of upstream suite.

### Ranked competitive workflow checks

1. **Jupyter / Colab: reproducible notebooks.** Use a synthetic CSV, two dependent Python cells and a chart; restart and rerun all, compare output and errors; export nbformat v4 and re-import in a clean profile, check cell IDs/types, execution order, outputs and file limitations. Clearly distinguish stored outputs from an active kernel.
2. **JupyterLite: runtime readiness/recovery.** Measure first-run download and initialization versus warm execution on desktop/mobile; cancel an infinite-loop fixture, then run a normal cell in a fresh sandbox. Verify state loss is explicit and stale worker output never overwrites the next cell. Keep auth and user storage out of the frame.
3. **Deepnote / Observable / marimo: clear narrative and project context.** Compare visible data-file names, cell error recovery, moving/editing nested document content without losing unrelated edits, and differentiated code/result/Markdown hierarchy; test undo and reload on two notebooks. Do not promise reactive execution or cloud collaboration beyond the declared sequential notebook scope.
4. **CodeMirror / Jupyter:** keyboard focus, cell-level navigation, completion/inspect affordances and touch controls; test accessible instructions rather than copying workstation shortcuts blindly. Browser package/runtime breadth, responsiveness and independent parity review remain unverified.


## Improvement history

- 2026-12-31: **Portable Unicode notebook exports and current-document tab labeling.** Export filenames preserve Unicode letters, digits and combining marks, normalize composition, sanitize delimiters, and bound filename length; previously non-Latin titles fell back to generic notebook filenames. Active tab names reflect the actual document immediately rather than a stale saved summary, supporting clear notebook navigation and portable document workflow (JupyterLab / JupyterLite). Deterministic coverage in `dec31-notebook-studio.test.ts`; direct route tests in `dec31-core.spec.ts` exercise title and export filename. Next: verify project-file portability beyond .ipynb and separate notebook/data backups. Existing reviewed JupyterLite/nbformat references remain reference-only for this change, no dependency or source adoption and no new score.
