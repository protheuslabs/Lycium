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
- Runtime capability manifest and execution guardrails: an opaque-origin `sandbox="allow-scripts"` iframe, blocked requests to the Lycium app origin, a 2 MiB aggregate source limit, a two-minute preview lifetime, and bounded console/network records.
- Project-wide relative-import resolution and named-export checks in the Problems panel. These are static checks, not full TypeScript type analysis.
- Playwright screenshot regression coverage for desktop and mobile Code Studio workspaces (`e2e/code-studio-visual.spec.ts`). Review intentional changes by updating the checked-in baseline images.

## Environment and integration backlog

### Browser build and Node.js runtime

- Bundle local multi-file imports and resolve package dependencies during builds. The current browser compiler transforms individual files; it does not bundle a project graph or install npm dependencies.
- Add a WebContainer or equivalent runtime for Node.js, npm scripts, package installation, framework dev servers, hot module replacement, and forwarded preview ports.
- Production WebContainers require `SharedArrayBuffer` and cross-origin isolation headers (`Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy`). This repo deploys a static export through GitHub Pages (`.github/workflows/deploy-pages.yml`), which does not allow configuring those response headers. Move to a host that supports them before enabling that runtime.
- Inline source maps are generated for browser-transformed files. Connect source maps to runtime error reporting so transformed-code errors reliably navigate to original TS/JSX lines; generate project maps for future bundled builds.
- Check browser support, package registry access, and runtime licensing when selecting the provider.

### Type and source-map intelligence

- Add semantic TypeScript checking and cross-file symbol navigation. Current project analysis catches unresolved local modules and named imports without loading full type declarations or a TypeScript language service into the browser.
- Map runtime stack locations through inline TS/JSX source maps so diagnostics reliably select original source lines.

### Lecture demonstrations and browser test coverage

- Add instructor/agent demonstrations through the existing Lecture Player and its single timeline after the shared artifact handoff protocol (`SVC-09`) is implemented. Follow the passive learner playback, deterministic seek, and authoring/live/playback boundaries in [the unified lecture contract](../architecture/unified-lecture-playback.md); do not embed the standalone Code Studio controls in learner playback.
- Extend visual baselines to the agent review panel, DOM inspector, network inspector, and themes as those interfaces stabilize. The current desktop/mobile workspace baseline runs on `macos-15` in `.github/workflows/code-studio-visual.yml` to keep font rendering consistent.

### Server-backed services

- Real-time multi-user editing and shared cursors need a collaboration service. Current cross-tab sync is local to same-browser tabs.
- Secure private environment variables, backend execution, persistent databases, and managed deployment need a server runtime and secret store.
- Git repository writes need an authorized OAuth or GitHub App service. Do not expose a write token in the static client.
- Add workspace quotas, resource monitoring, and idle shutdown with the selected runtime.

### Course exercise integration

- Add standalone course exercise workflows after the shared artifact handoff protocol (`SVC-09`) is implemented. The shared primitive is approved but queued in [the shared primitive catalog](../shared-primitives.md).
