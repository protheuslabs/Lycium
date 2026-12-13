---
tool: code-playground
name: "Code Studio"
classification: utility
subject: "General"
route: /utilities/code-playground
priority: flagship-candidate
review_status: reviewed
last_substantive_review: 2026-12-13
maturity: M1
---

# Code Studio

Code Studio is a browser-local web-project editor with an isolated preview. Its workspace can be docked and saved; its command panel is explicitly a browser-project-filesystem environment rather than a general operating-system shell. It does not claim npm installation, Node.js processes, Git writes, hosted deployment, or collaboration.

## Open-Source Implementations

| Project and reviewed revision | License | Source reviewed and adoption decision |
| --- | --- | --- |
| [Dockview](https://github.com/dockview/dockview/tree/v8.11.1), release `v8.11.1` (`5de4f0f5a48a8e9e7e1ab1bb8a0b0880f629cd7e`); installed `dockview-react@8.11.1` | MIT core; optional commercial Enterprise features are not used | Reviewed the React package/types and public panel/group API, including `DockviewApi`, `IDockviewPanelProps`, `IDockviewHeaderActionsProps`, panel lifecycle, JSON layouts and drag/docking. Adopted for the generic shell in `src/components/Workbench/DockableWorkbench.tsx`; only MIT core is used. |
| [FlexLayout](https://github.com/caplin/FlexLayout/tree/eeba39113d352c09de8c6df77ef0d94a28a9f755), HEAD on 2026-12-13 | MIT | Reviewed its JSON model, `Layout`/`Model` action architecture, tabsets, local-storage example and popout/window behavior. Credible alternative; not adopted because Dockview directly supplies the panel API and popouts needed by the existing React workbench, while FlexLayout would require another layout adapter and a second state model. |
| [VS Code](https://github.com/microsoft/vscode/tree/d4adb12bed8a8486bcf78a86e885f4edb939dfeb), HEAD on 2026-12-13 | MIT, with separately licensed extensions/assets | Reviewed workbench architecture and `src/vs/workbench` composition as a complete application. Too tightly coupled to its service/extension host and product architecture for selective reuse in a static Next app; no source copied. Keyboard and pane conventions remain interaction references. |
| [Eclipse Theia](https://github.com/eclipse-theia/theia/tree/236636fcd9789ecff11a6d83c77372c9d98c8bae), HEAD on 2026-12-13 | EPL-2.0 | Reviewed Theia's application shell and extension-based IDE composition. It is a complete platform requiring backend/plugin services; not suitable for this static, browser-local workspace. No source copied. |
| [xterm.js](https://github.com/xtermjs/xterm.js/tree/6.0.0), release `6.0.0` (`f447274f430fd22513f6adbf9862d19524471c04`) | MIT | Adopted `@xterm/xterm@6.0.0`, `@xterm/addon-fit@0.11.0`, `@xterm/addon-search@0.16.0` and `@xterm/addon-web-links@0.12.0`. Reviewed terminal and addon APIs. xterm is an emulator only; browser filesystem commands live behind the separate session backend. |
| [Hugging Face Transformers.js examples](https://github.com/huggingface/transformers.js-examples/tree/204b0948e88cd2bdc046316e78b754359653caea/code-completion) | Apache-2.0 example code; model weights retain their own licenses | Reviewed `code-completion/src/App.jsx`, `src/worker.js`, `package.json`, and the model list. The example runs generation in a worker but uses a Monaco action and 350M/500M-class model choices, appends output instead of offering cursor-aware ghost text, and does not establish a suitable ~100M model. Pattern evaluated; not copied. |
| [ONNX Runtime Web](https://github.com/microsoft/onnxruntime/tree/5a0880be80b0c885ec4905e00fb105cb5d88cc5b), HEAD on 2026-12-13 | MIT | Reviewed the browser WebAssembly/WebGPU execution path through the existing Speech Studio dependencies. No model with appropriate license, ONNX artifacts, and usable JS/TS/HTML results cleared the gate; no second inference stack was added. |

### Model registry decision

The shared evaluation registry is [code-studio-local-completion-evaluation.md](../../architecture/code-studio-local-completion-evaluation.md) and `apps/lycium-web/src/runtime/intelligenceModelRegistry.ts`. Mossez 100M and Wisp 110M were run locally; neither is shippable. TinyStarCoderPy's 164M ONNX export is documented but rejected without local quality evidence due its Python-only scope, use restrictions, and artifact size. Consequently, local AI completion, ghost text, download UI and inference status are **not implemented**. Do not suggest that accepted AI completion changes remain local when no inference feature is enabled.

## Current implementation

- `apps/lycium-web/src/components/Workbench/DockableWorkbench.tsx` composes panel definitions and presets over Dockview. It persists/restores layout JSON, opens repeated panels where enabled, adds panels into groups, exposes a searchable catalog, saves named layouts, restores presets, and supports Dockview docking, split, resize, maximize, collapse, close, and popout behavior.
- `apps/lycium-web/src/runtime/workbenchModel.ts` owns generic panel/preset contracts and layout validation. It has no project-model dependency.
- `apps/lycium-web/src/components/Utilities/codeStudioWorkbenchConfig.ts` registers the functioning editor, explorer, preview, project search, dependencies, history, debug console, problems, build output, network, DOM inspector, change review, settings, and terminal panels.
- `CodeStudioEditorGroup.tsx` supports separate editor groups while using the same project file state. `renderer="always"` keeps hidden panel components mounted so Dockview movement/layout changes do not reset preview state or editor group history.
- `CodeStudioTerminal.tsx` renders xterm with fit/search/web-link addons and multiple named sessions. `terminalSessionService.ts` separates session state from the backend. `browserFilesystemTerminal.ts` implements `pwd`, `ls`, `cd`, `mkdir`, `touch`, `cat`, `cp`, `mv`, `rm`, `clear` and `help` against the real Code Studio virtual project; it does not emulate OS processes, npm, network commands, or arbitrary shell chaining.
- The explorer has nested folders, active and dirty-file state, indentation, drag movement, file/folder action menus, and an overflow menu button aligned to each row center. Hovering a filename row does not paint its full background; the ellipsis control receives a compact hover/focus highlight.
- Preview source remains sandboxed and bounded (2 MiB); an explicit 30-minute maximum and 10-minute hidden suspension replace the earlier two-minute cutoff. Project source does not gain Lycium-origin or same-origin privileges.
- Runtime console records are bounded and separated from terminal/build output. Structured console values and circular references are normalized in `runtime/codeStudioConsole.ts`.

## Capability review

| Workflow | Status | Evidence or limitation |
| --- | --- | --- |
| Dock, split, resize, tabs, repeated panels, named layouts and restoration | implemented | `DockableWorkbench.tsx`, `workbenchModel.ts`; focused desktop browser checks pass. Drag-and-drop is provided by Dockview. |
| Keep editor and running preview state while changing presets | implemented | Stable preset panel ids and always-mounted panel renderer; `e2e/code-studio-workbench.spec.ts`. |
| Safe, honest project filesystem terminal | implemented | `browserFilesystemTerminal.ts`, `terminalSessionService.ts`; browser tests run actual `mkdir` and `touch` mutations. No general shell or process execution. |
| Explorer file actions, labels, keyboard tree semantics and narrow layouts | implemented | `CodePlaygroundUtility.tsx`, `codePlayground.css`; row/button center and menu-icon-only hover behavior have targeted browser assertions. |
| Console severity, structured/circular object handling and source-related entries | partial | `runtime/codeStudioConsole.ts`; console evaluation is independent from terminal, but a full debugger, pause/breakpoint support and source-map stack mapping are not present. |
| Local AI completions | missing | No candidate met license, useful completion, browser artifact and memory criteria. See model evaluation. No fake controls or paid fallback. |
| Node/npm/container runtime and package installation | intentionally excluded for this static deployment | GitHub Pages cannot set the required cross-origin isolation headers for the current WebContainer path; browser filesystem remains the supported runtime. |

## Verification and next steps

Verification on 2026-12-13: web typecheck, 782 web unit tests, import-boundary checks, data-boundary checks, the Code Studio responsive panel browser test, and focused workbench/explorer browser tests passed. Responsive checks exercised 200, 300, 400, 600 and 900 px panel widths plus a short 150 px panel; screenshots covered the console at 200–600 px and representative panels at 200 and 400 px. Production build and deployed-site verification are recorded in the completion report for this change.

The repository-wide tool metadata checker still reports missing entries for unrelated registered tools. Code Studio's metadata now satisfies the review-status and reference requirements. Remaining Code Studio priorities: improve transformed-source mapping; explore a deploy host with appropriate isolation only if Node runtime becomes a demonstrated requirement; revisit local completion only when an appropriately licensed 50–150M browser artifact passes real completion-quality and performance tests.

## External references

- [Visual Studio Code Debug Console](https://code.visualstudio.com/docs/debugtest/debugging#_debug-console)
- [Chrome DevTools Console](https://developer.chrome.com/docs/devtools/console/)
