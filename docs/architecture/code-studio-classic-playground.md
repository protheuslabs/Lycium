# Code Studio Classic Playground

The Playground and IDE use the same browser-local project, IndexedDB snapshots, CodeMirror editor, esbuild WASM compiler and opaque-origin preview. Switching views retains project data and editor history. Preview documents can restart when switching views. CSS-only edits update the running document when there are no imported modules or local assets and standard CSS is selected.

## Classic editor capability matrix

Reference [CodePen editor](https://blog.codepen.io/documentation/pen-editor/), [layout](https://blog.codepen.io/documentation/editor-view/), [resources](https://blog.codepen.io/documentation/adding-external-resources/), [console](https://blog.codepen.io/documentation/console/), [autosave](https://blog.codepen.io/documentation/autosave/), [forks](https://blog.codepen.io/documentation/forks/), [export](https://blog.codepen.io/documentation/exporting-pens/), [embedding](https://blog.codepen.io/documentation/embedded-pens/) and [limitations](https://blog.codepen.io/documentation/limitations/). This covers the Classic editing workflow, not the CodePen 2.0 platform.

| Capability | Status | Evidence or limitation |
| --- | --- | --- |
| HTML/CSS/JS panels and result | Implemented | Shared project; top/left/right, collapse, maximize, resize, preview/editor-only, fullscreen and saved layout |
| Live/manual execution | Implemented | Debounce, stop/restart, viewport presets, error banner and sandbox console |
| HTML fragments and page settings | Implemented | Title, language, classes, head, viewport; Markdown via Marked |
| CSS preprocessing | Implemented | CSS, SCSS, indented Sass and Less; external preprocessor imports are restricted |
| JS transformations | Implemented | esbuild TS/JSX/TSX; React package resolution uses CDN |
| External resources | Implemented | Ordered classic scripts and styles, module scripts, asset hints, enable/reorder/edit; module execution follows browser semantics |
| Console | Implemented | Existing structured inspector, filters, history, copy and sandbox evaluation |
| Editing | Implemented | CodeMirror, Emmet, folding, search, completion, formatting, shortcuts and manual format-on-save |
| Local projects | Implemented | Autosave toggle, manual save, last-opened project, snapshots, duplicate, rename and delete confirmation |
| Templates | Implemented | Built-in examples and browser-local personal templates |
| Import/export | Partial | HTML, compatible ZIP, CodePen-style src archives, Lycium build ZIP and source ZIP; export includes portable HTML and original sources |
| Sharing | Partial | Explicit size-limited self-contained links and existing artifact handoff; no hosted gallery or cloud sharing |
| Embedding | Implemented | Explicitly copied iframe with split/editor/results views and optional read-only mode; existing Slideshow handoff retained |
| Community | Excluded | Accounts, social features, collaboration and public hosting need separate infrastructure |
| Other preprocessors | Implemented with limits | CoffeeScript, Pug, Stylus and browser-target CSS prefixing are supported; arbitrary npm installation is not. |

## Acceptance projects

| Project | Verification |
| --- | --- |
| Basic HTML/CSS, counter | Browser preview and interactive counter; export opened from a local file |
| CSS animation, responsive landing, SVG, canvas, grid, form | Browser preview smoke checked; full interaction coverage remains partial |
| SCSS and Less | Browser templates verify rendered colors; deterministic compiler tests |
| Markdown | Browser heading and restore test; unit test |
| TypeScript and React | Browser template smoke and existing multifile compiler workflow |
| jQuery, Chart.js, Three.js | Browser template smoke; external CDN and WebGL availability remain environment-dependent |
| Bootstrap | Configured template; independent rendered verification pending |
| Multiple external resources | Ordered resource unit test; network-dependent combined workflow remains unverified |
| Syntax and runtime errors | Existing compiler diagnostics and sandbox console; dedicated browser scenarios remain to be expanded |
| Save/restore, fork | Browser restore tested; duplicate uses the existing project workflow, independent fork browser coverage pending |
| Browser-ready export | ZIP extracted and HTML opened as a local file with working counter |

## Implementation decisions and security

Reuse esbuild WASM, CodeMirror, TypeScript services, Prettier, fflate, existing IndexedDB storage and opaque-origin preview. Sass 1.93.3 is MIT, Less 4.4.2 is Apache-2.0, and Marked is MIT. Preprocessors load on demand. Pug and other optional processors are deferred until a concrete need exists. The library presets identify their licenses; GSAP uses its own standard license. CDN URLs and package resolution require network access and remain subject to upstream availability and supply-chain risks. HTTPS resource URLs are validated. Scripts execute in the sandbox, never in the trusted application document. Share links contain source code and should only be copied deliberately. Browser storage is local and can be evicted. Static hosting provides no private cloud storage or genuine npm installation.

## Verification

Chromium desktop and 390px mobile Playground tests cover editing, CSS-only state retention, preprocessing, save/restore, export, layout switching and invalid resource rejection. Existing IDE workbench tests cover multifile React and runtime controls. Manual Chromium inspection also used 1440px and 820px layouts. On this machine, development-server first preview took 3.2–4.1 seconds across desktop/tablet/mobile. A single desktop run measured approximately 892 ms for CSS, 917 ms for JavaScript rebuild, and 1,112 ms for first SCSS activation, including the default 400 ms debounce and browser automation overhead. These are local observations, not production guarantees. Chromium reported approximately 364 MB of JS heap in that development session, including the Next development application.

Remaining work includes independent browser tests for all external library interactions, richer dependency loading diagnostics, additional import edge cases, and broader production performance measurements.

## Workspace size review

CodeStudioWorkspace owns the stateful IDE and Playground interface, including existing dock panels, project actions and preview lifecycle. Its former CodePlaygroundUtility filename obscured its role as a complex Studio interface. The workspace is reviewed under the existing Studio interface limit. The new Playground presentation, preprocessing, import and export are separate modules with independent tests. Further splitting the remaining dock panel orchestration would require moving shared state and callbacks across boundaries without a current independent consumer.

## Final parity checkpoint

| Capability | Status | Evidence / limits |
| --- | --- | --- |
| Compiled inspection | Implemented, browser test added | Read-only HTML, CSS, JS and portable document; copy/download. Uses the export pipeline and existing JS source maps. HTML view is transformed body source, not a separate HTML bundle. |
| CSS processing | Browser verified | Optional normalize.css 8.0.1 (MIT), minimal reset, ordering, PostCSS nesting and Lightning CSS WASM 1.33.0 (MPL-2.0) browser target prefixing. Shared preview/export pipeline; no arbitrary PostCSS plugins. |
| CoffeeScript and Pug | Verified | CoffeeScript 2.7.1 (MIT) compiles scripts. Pug lexer 5, parser 6 and code generator 3 (MIT) compile in a disposable worker; expressions execute in an opaque, network-disabled frame. Browser tests cover expression rendering, include rejection and recovery. |
| Stylus | Browser verified | Lazy `stylus-lang-bundle` 0.64.0 (MIT) runs in a disposable worker. Browser tests cover variables, nesting, rejected filesystem imports and recovery. |
| Resource diagnostics | Partial | Duplicate insertion prevented, URL copying, ordered enable/reorder controls and observed iframe load/error status. Module execution errors may still require the console; load does not prove correct behavior. CDN references are not package installs. |
| Embedded execution | Browser verified with limits | Existing sandbox embed supports read-only/editable, split/results views, run/stop/reset, source download and IDE handoff. Playground artifacts reuse the workspace with isolated learner state and configurable actions. Versioned Zod artifact contract supports explicit permissions. Editable run/reset, handoff, resource failure and lazy Pyodide execution have browser coverage. Textual console output checks are supported. Static mode avoids editor initialization. |
| Console and lifecycle | Existing, partial verification | Existing isolated console and project snapshots remain in use; exhaustive runaway-script, archive and external library interaction coverage remains outstanding. |

CodePen's [Classic editor](https://blog.codepen.io/documentation/pen-editor/) is the interaction reference. [Lightning CSS](https://lightningcss.dev/) supplies browser-target prefixing; PostCSS and postcss-nested supply curated browser-compatible nesting. [Normalize.css](https://github.com/necolas/normalize.css) is bundled only when selected. Browser execution remains in the opaque-origin iframe. No paid compute or hosted project service is introduced.

Pug's [upstream browser guidance](https://github.com/pugjs/pug#browser-support) recommends precompilation. Its templates can execute JavaScript; the worker generates code and a network-disabled sandbox renders it, with a five-second timeout. Filesystem includes and inheritance are rejected. The MIT [Stylus browser bundle](https://github.com/openstyles/stylus-lang-bundle) runs in a disposable worker with a five-second timeout; filesystem imports and file functions are rejected.

Release gate: run focused pipeline tests, the compiled inspection browser test, existing Playground/IDE/Python regressions and a production build. Production latency and memory measurements, comprehensive CDN behavior tests, and full CodePen parity are not yet established. Prioritize those before CodePen 2.0 or StackBlitz work.

Additional Chromium acceptance checks passed for jQuery toggling, Bootstrap button styling, Chart.js canvas output, React/TypeScript state updates, Three.js WebGL initialization, and failed resource removal. These are development-server checks, not production deployment evidence. The archive import and artifact contract have focused unit coverage. Full release checks and production measurements remain outstanding.

## Production-build measurement

The opt-in `code-studio-performance.spec.ts` measures local production-build readiness with Playwright. On one local run, Chromium 1280x720 measured 602 ms to editor and 1,418 ms to preview, with 39.6 MB reported JS heap; emulated mobile 412x839 measured 598 ms, 1,430 ms and 37.3 MB. These include navigation and automation overhead and are not deployed production or physical-device measurements. The desktop/mobile development acceptance suite passed 33 of 34 on its first run; the mobile editor selector was corrected and that case passed on rerun.

A subsequent local production-build run measured desktop editor/preview at 1,056/2,340 ms and mobile at 1,173/2,137 ms. CSS/JS edits took 866/847 ms desktop and 846/836 ms mobile, including debounce and automation. One embed took 124/84 ms and four additional embeds 259/226 ms respectively; reported page JS heap after embed creation was 60.3/68 MB. These are single-run browser measurements, not total process memory or physical-device benchmarks. Python lazy execution, output checks, and duplicate/delete/restore after reload were separately verified in Chromium.

Static code blocks now use lazy syntax highlighting without mounting an editor or execution runtime. Production-build Chromium desktop and mobile tests verified highlighting and the absence of editing and run controls.

Both IDE and Playground ZIP imports now share bounded extraction: 10 MiB compressed and expanded limits, 512 entries, rejection of unsafe paths and case-conflicting names. Focused tests cover Unicode, nested paths, traversal, collisions, malformed ZIPs and oversized expansion.

Production-browser acceptance also verifies three consecutive embedded runs, interactive state reset, and iframe removal on stop. This establishes document teardown, not a guarantee of browser process memory reclamation or interruption of a synchronous infinite loop.

The console bridge limits output to 100 messages per second and 16,000 characters per message, with a throttling warning. Production-browser tests verify flooding and subsequent clearing. Synchronous runaway code still cannot be reliably interrupted by the host when the browser shares its event loop.

Individual desktop editor dividers support pointer and keyboard resizing and persist locally. Mobile retains tab navigation instead. The production-browser test checks keyboard resizing, persistence and reset.

Optional PostCSS 8 and postcss-nested processing runs before browser prefixing. Both are lazy-loaded, shared by preview and export, and report source errors. This is a curated plugin, not arbitrary user-supplied Node plugins. Production-browser tests cover nesting and unchanged authored source.

Version 2 instructional artifacts accept optional per-action visibility controls for run, stop, reset, source/output copy, source download and handoff. Visibility cannot grant execution or handoff permissions. Schema and production-browser tests cover restricted controls.

Playground artifacts reuse the Playground component with isolated learner state. Handoff explicitly opens the IDE after the shared-project review step. Production-browser tests cover both workflows.
