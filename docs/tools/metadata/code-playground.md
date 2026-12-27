---
tool: code-playground
name: "Code Studio"
classification: utility
subject: "General"
route: /utilities/code-playground
priority: maintenance-only
lifecycle: deprecated
improvement_disposition: maintain
autodev: frozen
successor: https://github.com/jakerslam/Runium
lifecycle_changed: 2026-12-27
review_status: reviewed
last_substantive_review: 2026-12-13
maturity: M1
---

# Code Studio

**Deprecated / frozen (2026-12-27):** New IDE development now takes place in [Runium](https://github.com/jakerslam/Runium). Keep this Lycium route, existing projects, source, public access behavior, tests and reusable primitives intact. Exclude Code Studio from routine AutoDev improvement selection and feature/maturity promotions. Only bounded critical correctness, data preservation, security escalation and shared release-blocking maintenance are in scope; no new IDE capabilities or destructive migration without explicit approval. The historical M1 assessment remains unchanged.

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
| [esbuild](https://github.com/evanw/esbuild/tree/v0.28.2), release `v0.28.2` | MIT | Reused the already-declared `esbuild-wasm@0.28.2` browser build API and virtual-filesystem plugins. It bundles project-local JS/TS/JSX/TSX, CSS, JSON, and imported assets. External packages use the declared `package.json` version or range through esm.sh; this is browser CDN delivery, not npm installation. The app's existing iframe sandbox disallows same-origin; therefore local modules are bundled inline rather than loaded from parent-origin blob URLs. |
| [source-map-js](https://github.com/7rulnik/source-map-js/tree/1.2.1), release `1.2.1` | MIT | Reused the existing lightweight source-map consumer to resolve esbuild's inline bundle maps back to original project files and locations. It runs in the parent IDE context; the sandbox remains opaque-origin. |

### Model registry decision

The shared evaluation registry is [code-studio-local-completion-evaluation.md](../../architecture/code-studio-local-completion-evaluation.md) and `apps/lycium-web/src/runtime/intelligenceModelRegistry.ts`. Mossez 100M and Wisp 110M were run locally; neither is shippable. TinyStarCoderPy's 164M ONNX export is documented but rejected without local quality evidence due its Python-only scope, use restrictions, and artifact size. Consequently, local AI completion, ghost text, download UI and inference status are **not implemented**. Do not suggest that accepted AI completion changes remain local when no inference feature is enabled.

## Current implementation

- `apps/lycium-web/src/components/Workbench/DockableWorkbench.tsx` composes panel definitions and presets over Dockview. It persists/restores layout JSON, opens repeated panels where enabled, adds panels into groups, exposes a searchable catalog, saves named layouts, restores presets, and supports Dockview docking, split, resize, maximize, collapse, close, and popout behavior.
- `apps/lycium-web/src/runtime/workbenchModel.ts` owns generic panel/preset contracts and layout validation. It has no project-model dependency.
- `apps/lycium-web/src/components/Utilities/codeStudioWorkbenchConfig.ts` registers the functioning editor, explorer, preview, project search, dependencies, history, debug console, problems, build output, network, DOM inspector, change review, settings, and terminal panels.
- `CodeStudioEditorGroup.tsx` supports separate editor groups while using the same project file state. `renderer="always"` keeps hidden panel components mounted so Dockview movement/layout changes do not reset preview state or editor group history.
- `CodeStudioTerminal.tsx` renders xterm with fit/search/web-link addons and multiple named sessions. `terminalSessionService.ts` separates session state from the backend. `browserFilesystemTerminal.ts` implements `pwd`, `ls`, `cd`, `mkdir`, `touch`, `cat`, `cp`, `mv`, `rm`, `clear` and `help` against the real Code Studio virtual project; it does not emulate OS processes, npm, network commands, or arbitrary shell chaining.
- The explorer has nested folders, active and dirty-file state, indentation, drag movement, file/folder action menus, and an overflow menu button aligned to each row center. Hovering a filename row does not paint its full background; the ellipsis control receives a compact hover/focus highlight.
- `codePlaygroundCompiler.ts` uses esbuild's browser WASM `build()` API with a virtual project filesystem, relative/root/nested import and directory-index resolution, package.json version/range selection, CSS and JSON modules, data-URL static asset embedding, and inline source maps. A module script declared by `index.html` selects the project entry when present. Missing local modules fail the build with their importer path. External packages are mapped to declared esm.sh versions/ranges; this does not install packages or run npm scripts.
- Preview source remains sandboxed and bounded (2 MiB); an explicit 30-minute maximum and 10-minute hidden suspension replace the earlier two-minute cutoff. Project source does not gain Lycium-origin or same-origin privileges. The bundle is embedded directly in the sandboxed srcdoc; parent-origin blob URLs are rejected by Chromium in an opaque-origin frame.
- Runtime console records are bounded and separated from terminal/build output. Structured console values and circular references are normalized in `runtime/codeStudioConsole.ts`.

## Capability review

| Workflow | Status | Evidence or limitation |
| --- | --- | --- |
| Dock, split, resize, tabs, repeated panels, named layouts and restoration | implemented | `DockableWorkbench.tsx`, `workbenchModel.ts`; focused desktop browser checks pass. Drag-and-drop is provided by Dockview. |
| Keep editor and running preview state while changing presets | implemented | Stable preset panel ids and always-mounted panel renderer; `e2e/code-studio-workbench.spec.ts`. |
| Safe, honest project filesystem terminal | implemented | `browserFilesystemTerminal.ts`, `terminalSessionService.ts`; browser tests run actual `mkdir` and `touch` mutations. No general shell or process execution. |
| Explorer file actions, labels, keyboard tree semantics and narrow layouts | implemented | `CodeStudioWorkspace.tsx`, `codePlayground.css`; row/button center and menu-icon-only hover behavior have targeted browser assertions. |
| Console severity, structured/circular object handling and source-related entries | partial | `runtime/codeStudioConsole.ts`; console evaluation is independent from terminal, but a full debugger, pause/breakpoint support and source-map stack mapping are not present. |
| Local AI completions | missing | No candidate met license, useful completion, browser artifact and memory criteria. See model evaluation. No fake controls or paid fallback. |
| Node/npm/container runtime and package installation | intentionally excluded for this static deployment | GitHub Pages cannot set the required cross-origin isolation headers for the current WebContainer path; browser filesystem remains the supported runtime. Current esm.sh imports provide browser package delivery, not installation, process execution, or lockfile integrity. |

## Verification and next steps

Verification for the current compiler/source-map change on 2026-12-13: TypeScript typecheck passed; 8 focused Vitest cases passed across the project bundler, TS service, and model registry; Chromium E2E built and ran the multi-file React/TypeScript fixture and verified a thrown runtime error maps to `src/components/App.tsx`; import and data-boundary guards passed; optimized webpack production build passed. The browser fixture covers nested TSX imports, JSON, CSS, SVG data imports, `package.json` pins, opaque-origin sandbox execution, and console error source mapping.

### Repository-wide CI baseline

Main CI run [49111610276](https://github.com/protheuslabs/Lycium/actions/runs/49111610276) passed web build/typecheck, API, workers, source-index, and code-size, but all eight repository-wide browser E2E shards failed. The failure logs show widespread navigation/action timeouts, failed API preloads, and a smaller set of hydration mismatches and stale/ambiguous selectors. Code Studio's dedicated visual workflow passed. The active [CI repair PR #5](https://github.com/protheuslabs/Lycium/pull/5) fixes targeted test maintenance and its latest web-and-contracts check is green; the full eight-shard suite still needs a fresh run before claiming the repository-wide browser baseline is resolved.

The automated release/tag correction is tracked separately in [PR #16](https://github.com/protheuslabs/Lycium/pull/16). Its checked run predates current `main` and fails the then-current typecheck and older flat LoC threshold; the current graduated LoC policy passes, and the release fix should be retested after rebasing through its existing workflow rather than duplicated here.

The repository-wide tool metadata checker still reports missing entries for unrelated registered tools. Code Studio's metadata now satisfies the review-status and reference requirements. Historical Code Studio priorities (superseded by the freeze; retained for context, not active Lycium backlog): connect source-mapped runtime locations to the debugger workflow, provide usable package declaration files and richer language-service navigation, evaluate local model inference after confirming artifact licensing and reducing the ~487 MB Qwen candidate footprint, and improve test/runtime execution beyond the current browser-only environment. Explore a deploy host with appropriate isolation only if Node runtime becomes a demonstrated requirement.

## External references

- [Visual Studio Code Debug Console](https://code.visualstudio.com/docs/debugtest/debugging#_debug-console)
- [Chrome DevTools Console](https://developer.chrome.com/docs/devtools/console/)

- [CodePen Editor View](https://blog.codepen.io/documentation/editor-view/) — competitive/workflow: edit, save and fork front-end experiments with preview and external resources; historical reference for editor/preview separation and project portability.
- [StackBlitz](https://developer.stackblitz.com/guides/user-guide/what-is-stackblitz) — competitive: in-browser web IDE with Node-capable WebContainers; reference for runtime distinctions and honest browser-only scope.
- [Replit Preview](https://docs.replit.com/features/editor/preview) — workflow: preview and interact with the running app from the editor; relevant to fast edit/run feedback and explicit runtime state.
- [Runium](https://github.com/jakerslam/Runium) — designated successor, not external competitor; direct future IDE development there rather than duplicate features here.

December 27 review: first-party documentation, not hands-on comparative runs. Historical references retained for future maintenance and shared primitives only; active roadmap has moved to Runium.
