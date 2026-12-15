# Code Studio implementation status

## Implemented in the static browser app

- CodeMirror editor with HTML/CSS/JS/JSX/TS highlighting, autocomplete, multi-cursor selection, bracket matching, folding, syntax diagnostics, per-file history/cursor/scroll state, project search/replace, Ctrl/Cmd-click relative-import navigation, and lazy Prettier formatting.
- Nested file/folder operations, upload and download, ZIP import/export, conflict choices, binary previews, undo for file operations, and IndexedDB project persistence.
- Version snapshots with restore, comparison, periodic checkpoints, cross-tab updates, and a conflict choice when both tabs edit one project.
- Quick open, command palette, run/stop/refresh, preview device sizes, URL path navigation, standalone sandboxed preview, runtime console reporting, source-linked errors, and a Problems panel.
- Start screen, project templates, split editor panes, dark/light editor themes, keyboard resizing, mobile editor/preview tabs, share links, read-only preview, and save-a-copy flow.
- Lazy esbuild WASM compilation for TS, TSX, JSX, and JS entry files, with inline source maps. The React + TypeScript starter runs in the isolated preview and loads React through the package import map.
- Emmet abbreviation expansion in HTML and CSS editors.
- `window.lyciumCodeStudio` agent API for project/file access, staged change proposals, preview execution, DOM inspection, console logs, and network records. File edits remain pending until a person accepts them in the side-by-side diff reviewer.
- Preview DOM inspection by click or selector, including element structure, attributes, geometry, and computed CSS. Network panel records Fetch and XHR status/failure, duration, content type, and redacted URL (query values are hidden).
- Runtime capability manifest and execution guardrails: an opaque-origin `sandbox="allow-scripts"` iframe, blocked requests to the Lycium app origin, a 2 MiB aggregate source limit, a 30-minute preview lifetime, 10-minute suspension while hidden, and bounded console/network records.
- Full project semantic type diagnostics through a lazily loaded TypeScript Language Service in a Web Worker, with cross-file definition navigation. Local project modules are type checked against TypeScript's standard libraries; packages not installed in the browser sandbox are represented as `any`.
- Playwright screenshot regression coverage for desktop and mobile Code Studio workspaces (`e2e/code-studio-visual.spec.ts`). Review intentional changes by updating the checked-in baseline images.
- Typed `SVC-09` artifact handoff from Code Studio to Slideshow. Code Studio publishes up to 12 saved source snapshots; Slideshow inserts them as a code demonstration, supports live presenter stepping and sentence cues, and reconstructs the selected step on seek. Payloads above 64 KiB use the IndexedDB blob store; artifacts are limited to 2 MiB.
- Lecture playback renders the authored HTML/CSS step in a sandbox with scripts disabled. Live presenter mode can execute the demo in the existing isolated preview sandbox, with the same source-size and 30-minute runtime limits as Code Studio.

## Dockable workspace and panel refinement

- Dockview now hosts reusable workspace layouts, editor groups, preview, file explorer, project search, history, dependencies, terminal, Debug Console, Build Output, Problems, Network Inspector, DOM Inspector, settings, and change review. Layout state and named presets persist in browser storage; opening/moving panels preserves editor and live preview state.
- Terminal uses xterm.js and a separately tested session service connected to the project's browser virtual filesystem. Supported file commands operate on real project files; OS shell, npm, and arbitrary processes remain explicitly unavailable.
- Debug Console and Build Output use compact toolbar/status primitives, filtering/search, chronological output, severity, expandable structured console values, source navigation, command history, clear/copy, and configurable auto-scroll. Preview, Problems, Network Inspector, Terminal, and explorer controls adapt to dock-container width; short panels hide secondary status first.
- `e2e/code-studio-workbench.spec.ts` and `e2e/code-studio-panels-responsive.spec.ts` exercise real file mutations, preview preservation, console evaluation, request capture, dock widths, and short panel layouts. Record the result of the latest focused runs in [Code Studio metadata](../tools/metadata/code-playground.md).
- Menu buttons in file rows are centered independently from the filename control; the existing filename hover color remains unchanged and only the three-dot button receives a compact hover/focus fill.

## Environment and integration backlog

### Browser build and Node.js runtime

- Bundle local multi-file imports and resolve package dependencies during builds. The current browser compiler transforms individual files; it does not bundle a project graph or install npm dependencies.
- Add a WebContainer or equivalent runtime for Node.js, npm scripts, package installation, framework dev servers, hot module replacement, and forwarded preview ports.
- Production WebContainers require `SharedArrayBuffer` and cross-origin isolation headers (`Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy`). This repo deploys a static export through GitHub Pages (`.github/workflows/deploy-pages.yml`), which does not allow configuring those response headers. Move to a host that supports them before enabling that runtime.
- Inline source maps are generated for browser-transformed files. Connect source maps to runtime error reporting so transformed-code errors reliably navigate to original TS/JSX lines; generate project maps for future bundled builds.
- Check browser support, package registry access, and runtime licensing when selecting the provider.

### Type and source-map intelligence

- Load type definitions for package modules when a browser package installation/runtime is added. Current browser checks intentionally report external packages as `any` because the static sandbox does not install npm dependencies.
- Map runtime stack locations through inline TS/JSX source maps so diagnostics reliably select original source lines.

### Lecture demonstrations and browser test coverage

- Extend SVC-09 beyond the Code Studio → Slideshow consumer as additional tools adopt the shared envelope and blob store.
- The Code Studio → Slideshow demo uses authored snapshot steps and the existing sentence cue timeline. Learner playback remains passive and deterministic; only the live presenter can run code. Cross-device sharing of local artifact records still requires an explicit artifact transfer or hosted storage path.
- Retain the responsive panel visual baselines and extend them to the agent review panel and DOM inspector when their UI changes. The desktop/mobile workspace and desktop lecture-demo baselines run on `macos-15` in `.github/workflows/code-studio-visual.yml` to keep font rendering consistent.

### Server-backed services

- Real-time multi-user editing and shared cursors need a collaboration service. Current cross-tab sync is local to same-browser tabs.
- Secure private environment variables, backend execution, persistent databases, and managed deployment need a server runtime and secret store.
- Git repository writes need an authorized OAuth or GitHub App service. Do not expose a write token in the static client.
- Add workspace quotas, resource monitoring, and idle shutdown with the selected runtime.

### Course exercise integration

- Add standalone course exercise workflows after the shared artifact handoff protocol (`SVC-09`) is implemented. The shared primitive is approved but queued in [the shared primitive catalog](../shared-primitives.md).
