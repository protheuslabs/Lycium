# Code Studio 2.0 development record

## File-isolated test runs

All-files JavaScript/TypeScript test runs now use a fresh disposable worker per
file. Module globals and loading failures are isolated; a failed file does not
prevent subsequent files from running. Cancellation still stops the whole run.
The browser regression covers independent globals and recovery from a module
loading failure. This remains a selected Vitest-compatible API, not Vitest.

The advanced project search panel also supports replacing matches in a selected file, with confirmation and a recovery snapshot. Scoped replacement passed unit and desktop/mobile browser tests.

## Cancellation during compilation

Build and test callers can stop waiting for shared compilation promptly on cancellation. The underlying esbuild task may continue; this is not hard compiler termination. Shared work remains usable by other callers. Focused cancellation tests and TypeScript passed locally.

## Live test progress

The isolated test worker reports bounded per-test progress to the project test panel before the suite finishes. Final reports, cancellation and worker teardown remain separate. Desktop/mobile browser tests and TypeScript passed locally.

## Inline signature help

The CodeMirror editor displays TypeScript signature help at the cursor while editing a call, emphasizing the active parameter. Requests are debounced and stale responses discarded. The language service test and desktop/mobile browser tests passed using the regenerated worker. Hover help remains available separately.

## Project search and replacement

Project search and replacement share literal and regex matching rules, skip binary assets, and bound displayed results. Replace-all requires confirmation and saves a recovery snapshot before editing. Literal replacement preserves dollar signs. Focused tests and desktop/mobile browser replacement checks passed locally.

## Local Git conflict resolution

The Git panel can preview conflicting text versions, accept edited or side-selected resolutions, and create a real two-parent merge commit. Preview does not modify the working tree. Resolution checks branch IDs and clean status again. Binary, ambiguous-path and delete conflicts remain unsupported and abort. A nested-file conflict was resolved in desktop and mobile browser tests; TypeScript passed.

## Imported CSS live preview

Plain CSS edits, including imported stylesheets, can update the preview without restarting its JavaScript state. Styles are compiled through the existing pipeline. CSS modules, preprocessors, binary assets and structural changes still use full reloads. Focused unit tests and desktop/mobile browser tests verified state preservation locally. This is CSS replacement, not JavaScript HMR.

## Portable project restoration

Export build archives can be reopened through Import. The manifest is validated before creating a new project identity: paths, duplicate names, entry points, configuration, HTTPS resources, package locks and bounded declaration snapshots are checked. The original project is not replaced. Portable HTML preserves resolved dependency pins but still requires CDN access when external packages are used. Focused import tests, TypeScript and the static production export passed locally. Hosted checks and deployment remain unverified.

## Incremental module graph checkpoint

Plain JS/TS builds reuse the compiled bundle when only non-graph files change. The cache checks project structure, configuration, HTML, CSS and every recorded graph input; it returns current unrelated files. Framework and Sass projects still use full rebuilds because their compilers can read additional inputs. This is not hot module replacement. The focused compiler tests, static export, and desktop/mobile React and binary preview tests passed locally.

## Latest local checkpoint

The static production export passed at `542a744c`. Against that export, 79 Playwright cases passed and one was skipped across Chromium desktop and emulated mobile. TypeScript and the focused archive-import tests passed. Archive imports preserve nested paths and binary content, reject traversal, and support explicit conflict choices. Workspace asset previews load on demand. Python agent execution uses the existing permission-gated Pyodide kernel, not a Node process.

PR #68 remains open with hosted checks queued. These local results do not establish deployment; merge and hosted verification remain outstanding. Browser runtime isolation and package delivery remain subject to the limitations below.

## Hosted Classic baseline verification

The deployed Code Studio URL returned HTTP 200 and hydrated in Chromium at desktop and emulated iPhone 13 sizes. Switching to IDE and back, running the default project and clicking the counter produced 1 on both. This verifies the currently hosted Classic experience, not this branch. The latest main SHA at inspection was `aeb192b1`; the Pages workflow for it was pending. PR #68 checks were queued with no assigned runner, so the new workspace has not been deployed or verified on the hosted site. No release checks were bypassed.

## Portable agent exports

Authorized agents can export source or a compiled portable build as a base64 ZIP. The UI and agent share the archive encoder; build export additionally requires execution and network permission. The export and agent tests, typecheck and static production build passed locally.

## Operation lifecycle and debugging boundary

Agent builds, multi-entry builds, test reports, tests and dependency resolution now share bounded operation receipts. Cancellation aborts network and test work; compilation already inside esbuild may continue until it returns, but its result is discarded. Dependency state is checked again before applying a resolved lock. The local static export, focused agent browser tests and TypeScript check passed.

The preview console provides mapped exception frames, event history and request inspection, not a debugger protocol. A sandboxed iframe cannot reliably suspend synchronous code or inspect lexical scopes from its parent. The disposable test worker can be terminated but does not provide DOM access. Chrome DevTools Protocol requires a privileged external debugging endpoint; exposing it to arbitrary projects is not appropriate for the static deployment. A future debugger would need an isolated execution target with an actual debugger engine and verified pause/step/scope semantics. No simulated breakpoints are offered.

The Primitive Value catalog records local package, Git and operation services without claiming independent adoption or native process execution.

## Final local release checkpoint

At 8820c42c, the static export and 105 focused unit tests passed. The full Code Studio Playwright run against that export passed 100 cases with 6 skipped across Chromium desktop and emulated mobile. Visual build-output snapshots mask the nondeterministic log while separately asserting build completion. This is local evidence, not a hosted deployment. The PR's hosted checks remain queued.

Local Git supports three-way merges, with browser coverage for conflicts and agent staging/commits. Agent test operations expose cancellable receipts. Passive lecture demos run authored scripts in an opaque-origin iframe with input interception and a restrictive network policy; they are not a general-purpose process runtime.

## Local Git merge checkpoint

The local Git panel supports three-way merges with an explicit author and refuses dirty working trees. Conflicts abort rather than silently changing the editor; interactive conflict resolution remains unimplemented. Three Chromium static-export tests passed for archive transfer, fast-forward and divergent merges. Terminal command/path completion retains the original filesystem regression suite.

## Reference repair and source-map verification

Filesystem moves repair supported literal HTML and CSS asset references as well as module imports. Dynamic references still require review. Preview stack mapping now accepts only the explicitly labeled generated bundle, not arbitrary external frames. The focused compiler and stack tests (26 tests), TypeScript check, static production export and Chromium nested React exception navigation passed locally. Hosted deployment remains unverified.

## Static export verification

At dff36150, the Next.js static export succeeded with the `/Lycium` base path. A local HTTP server served the exported files under that path. Ten Playwright tests passed across Chromium desktop and mobile emulation: agent correction, cancellation, Git archive transfer, Git branch/merge and workspace switching. This verifies the local static output, not a hosted Pages deployment. PR #68's hosted checks remain queued without assigned runners.

## Current local production-build checkpoint

Revision bef21d3a passed the local webpack production build and TypeScript check. Seven Chromium desktop tests passed, including the Slideshow demonstration, agent correction, cancellation, local Git, workspace switching and opt-in performance tests. Mobile Chrome emulation passed four workflows; the lecture demo was skipped. These are local production-build results, not hosted deployment or physical-device results.

On a single 1280x720 Chromium run, editor readiness was 766 ms and first preview 1,584 ms; CSS and JavaScript edits took 854 and 824 ms respectively. The first embedded editor took 89 ms and four additional embeds took 239 ms. Reported JS heap was 39.6 MB at initial readiness and 64 MB after embeds; this is not total browser memory. Treat these as illustrative measurements, not a performance guarantee.

The workspace supports explicit multiple-entry builds, bounded build caching, CSV imports, runtime performance events and structured build results. Browser bundling still does not execute Node processes; local Git is not remote Git, and runtime event inspection is not a breakpoint debugger. Hosted CI, merge and deployed verification remain separate release gates.

## Latest verification

At revision 14c4ea9c, a local Next.js webpack production build completed TypeScript and generated 249 static pages. The build emitted upstream dependency warnings. Against that production server, six focused Chromium desktop workflows and the same six emulated mobile workflows passed: agent correction, runaway test cancellation, local Git branch/merge, and Vue/Svelte/Preact interaction. The Git test needed an exact selector and readiness wait; it passed after correction. This is not a hosted deployment.

Lecture demos now retain validated direct package locks in addition to declarations and assets. Transitive CDN resources remain outside the artifact's reproducibility guarantee.

Local Chromium passed the Preact nested-component interaction, agent correction/test workflow and runaway-test cancellation. Vue and Svelte interactions also passed previously. Tests now execute in disposable opaque-origin module workers with network blocked by CSP; these workers do not provide DOM access. Test failures can link to source maps when the stack includes a mapped bundle location.

Dependency discovery queries npm explicitly. Direct locks record declared dependencies and peer requirements; reports flag missing or incompatible peers. This is not a transitive npm lock. Asset reference discovery is limited to literal paths; dynamic references require review before deletion. Git offers line comparison and text-file restoration from HEAD.

Production deployment and hosted CI remain unverified: PR #68 checks were queued at the latest inspection. Local static export subsequently passed. No release gate was bypassed.

## Latest editor and educational checkpoint

The TypeScript service invalidates changed content even when file lengths match. Explicitly downloading locked package declaration snapshots enables package-aware diagnostics and signature inspection. Snapshots are bounded to 100 files / 2 MB, read-only, and separate from editable source. Package export maps and transitive type acquisition are not fully supported.

Lecture artifacts retain supported base64 image/font assets and declared dependencies per stage, within the existing 2 MiB artifact limit. Slideshow compiles these inputs through the existing preview pipeline. The artifact does not carry installed packages or guarantee external CDN availability.

Vue and Svelte interactive counter acceptance cases passed in local Chromium against the development server. Both rendered and changed from Count: 0 to Count: 1. Disk exhaustion prevented Playwright from writing its final run metadata, but both assertions passed. Production and mobile verification remain outstanding.

## Local filesystem benchmark

The Vitest synthetic benchmark (`vitest bench --run src/runtime/codeStudioFilesystem.bench.ts`) measured mean edit/copy times of 0.011/0.023 ms for 10 files, 0.095/0.204 ms for 100 files, and 0.912/2.058 ms for 1,000 files. This measures in-memory project operations on the local Node runtime, not IndexedDB, UI rendering, or physical devices. Re-run on the same machine for comparisons.

Local Git supports three-way merges with a clean working tree; conflicts are reported without changing the editor. Remote operations are not supported.

Git browser acceptance tests passed against the local static export.

## Baseline and release gate

The Classic release was merged at aeb192b1. At the start of this checkpoint, Pages last deployed 1507b3bc; the main-branch Pages, CI and visual workflows were pending or queued. A merge is not a deployment. Recheck the workflow and deployed SHA before declaring Classic production verification complete.

The last local static-export browser run passed 53 desktop/mobile tests, with one desktop-only test skipped on mobile. This is not a hosted production test.

## Comparison

Reference: [CodePen 2.0 launch](https://blog.codepen.io/2026/07/23/two-point-oh/), [editor migration](https://blog.codepen.io/docs/what-changed/), [documentation](https://blog.codepen.io/docs/), [embeds](https://blog.codepen.io/docs/embeds/). This compares local development, not hosted community features.

| Capability | Status | Evidence or limitation |
| --- | --- | --- |
| Multi-file projects | Partial | Advanced workbench and compiler; framework coverage remains uneven |
| Filesystem | Partial | Nested paths, explorer and project operations; bulk operations need coverage |
| Assets | Partial | Binary imports and preview URLs; reference discovery and cleanup incomplete |
| Dependencies | Partial | Declared CDN modules, not npm installation |
| Package resolution | Partial | Explicit versions; no transitive lockfile |
| HTML/CSS/JS | Verified locally | Classic static-export browser suite and compiler tests |
| Frameworks | Partial | React, Vue, Svelte and Preact counter interactions passed local browser tests. Imported CSS modules, Vue style modules, local blocks and inline Sass/SCSS compile locally. Sass resolves project-local partials, `@use` and `@forward` without remote access. Remote scripts remain unsupported. |
| Editor intelligence | Partial | CodeMirror and TypeScript project service; package types limited |
| Configuration | Partial | Shared project configuration; no general build config execution |
| Preview | Verified locally | Isolated iframe, CSS-only updates and full rebuilds, not HMR |
| Debugging | Partial | Console, mapped errors and network inspection; isolated single-file JS stepping is separate from the live browser preview. |
| Templates | Partial | Local templates and Classic examples |
| Import/export | Verified locally | Bounded ZIP and portable HTML workflows |
| Embedding | Verified locally | Shared and instructional artifacts reuse Playground |
| Sharing | Partial | Size-limited links; no hosted collaboration |
| Responsive workflows | Verified locally | Chromium desktop and emulated mobile |
| Persistence | Verified locally | IndexedDB, snapshots and restore; browser eviction possible |
| Workspace | Partial | Simple/Advanced share project state; Advanced uses dockable layout |
| Performance | Partial | Local measurements only, not physical devices |
| Accessibility | Partial | Keyboard and labeled controls; comprehensive audit outstanding |
| Hosted deployment and collaboration | Excluded | Requires separate hosting, identity and collaboration decisions |
| Node processes and npm install | Missing | Browser bundling is not Node execution |
| Git | Partial | isomorphic-git and LightningFS support working-tree sync, staging, commits, history, branches, merges and public HTTPS clone/fetch/fast-forward pull where CORS permits. Remote push and authentication are unsupported. |

## Workspace checkpoint

Simple defaults for new users; Advanced opens the existing workbench on the same project. Legacy playground/IDE preferences remain compatible. Simple warns when multiple files of one language cannot be edited there; it does not delete them. The advanced workbench loads on demand.

Advanced explorer supports selecting multiple paths for copy, move and recursive deletion. The shared filesystem service validates the entire operation before the workspace applies it, preserves selected directory contents and empty folders, and supports undo. Nested selections are reduced to their parent. Unit tests cover conflicts and preservation of the original project.

## Dependency and build checkpoint

Advanced dependency resolution queries the npm registry and persists exact direct versions, bounded transitive versions and reported licenses for browser CDN imports. Version ranges use semver 7.7.4 (ISC). A changed request invalidates its lock. Resolution uses a flat graph per root, reports conflicting ranges, and limits traversal to 200 packages and 20 levels. It is not npm installation or a guarantee of CDN availability. Registry failures are reported; no lifecycle scripts execute.

Compiled imports pin recorded transitive versions and compatible directly locked dependencies and peers through esm.sh's documented `deps` parameter, including package subpaths. This avoids duplicate shared runtimes such as React when resolving React DOM. Lecture artifacts retain validated dependency metadata; the permission-aware agent can resolve locks with dependency, write and network grants. A desktop/mobile production-export test exercised a pinned React render and interaction with mocked registry metadata. The CDN still controls delivery; this is not an integrity-verified npm lockfile.

The agent build operation requires execute and network permission and returns a build ID, SHA-256 input revision, duration, diagnostics, generated files, dependency report and source map when available. It uses the existing browser compiler. Builds are not Node processes.

The lazy Vue SFC adapter uses @vue/compiler-sfc 3.5.22 (MIT) for script, template and scoped CSS. External SFC blocks, CSS modules and style preprocessors are rejected. Svelte 5.39.6 (MIT) compiles client components with injected CSS. Both have reactive counter templates and compiler unit tests; browser execution remains unverified. Runtime packages are separately declared browser dependencies. Binary assets imported by the compiler are decoded from project data URLs.

The isolated test harness supports multiple test files, nested suites, async tests, per-file setup/teardown, suite lifecycle hooks and durations. It is a small compatible API, not Vitest or Jest; external test dependencies are not installed.

Local Git uses isomorphic-git 1.34.2 (MIT) and LightningFS 4.6.2 (MIT), loaded on demand. Its IndexedDB repository is separate from project snapshots and is not included in source exports. No credentials or remote write operations are supported. Branch checkout saves an editor snapshot before replacing the working files.

Public HTTPS clone, fetch and fast-forward pull use a bounded browser transport. Redirects, credentials and private endpoints are rejected; servers must allow browser CORS. GitHub and GitLab public endpoints did not expose the required CORS access in the deployed-origin probe. Local smart-HTTP fixture tests passed on desktop and mobile; this does not establish compatibility with every public host.

## Browser Node feasibility

### Additional runtime candidate: almostnode 0.2.14

The npm package reports MIT and 16,003,376 unpacked bytes. An isolated local Node-hosted probe installed with scripts disabled and ran `npm test` against the virtual filesystem, producing `result 42` and `out.txt`. This is not a browser compatibility or security verification. The package explicitly warns that `createContainer()` runs untrusted code on the host thread; its `createRuntime()` isolation guidance requires a separate sandbox origin and service worker. Do not import the host-thread API into Code Studio. A browser proof requires an authorized isolated origin, review of transitive dependencies, network and lifecycle restrictions, and independent termination tests. No runtime dependency or hosting was added. See [upstream](https://github.com/macaly/almostnode) and its [sandbox guidance](https://github.com/macaly/almostnode#sandbox-setup).

The existing esbuild WASM pipeline compiles browser modules; it does not execute Node, npm scripts, or servers. [WebContainers](https://webcontainers.io/guides/quickstart) provides a genuine process API but requires cross-origin isolation and SharedArrayBuffer. Its [commercial terms](https://webcontainers.io/enterprise) require a commercial license for production for-profit usage. [Browser support](https://webcontainers.io/guides/browser-support) varies by engine. GitHub Pages does not provide configurable COOP/COEP response headers. No paid runtime or hosting is authorized here.

WASI alone does not supply Node's APIs, npm installation, or server networking. A self-hosted alternative must independently demonstrate process termination, filesystem isolation, browser networking, npm compatibility and license provenance before integration. Preserve the current sandbox and do not label static bundling as Node execution. Revisit a separately hosted isolated origin only with explicit authorization.

Next: verify the hosted release, then improve filesystem transactions and assets, deterministic dependency metadata, framework compilation and package-aware types. Evaluate isomorphic-git for local Git and WebContainers licensing, isolation headers and hosting before any Node runtime integration. No paid services or hosting changes are assumed.

## Release verification checkpoint

The static production export and TypeScript check passed locally. The initial desktop/mobile browser run had 133 passes, 6 skips and 3 failures. Follow-up runs passed the PostCSS mobile regression and both divergent-merge cases after fixing stale project synchronization. The Git panel now reads the latest project on refresh and merge, and explicitly materializes the merged tree. Hosted CI remains queued; local success is not a deployment confirmation. Node processes, npm lifecycle execution and remote Git remain unsupported.

### Interactive demonstration checkpoint

Standalone Slideshow presentation playback supports stage-local source experiments, explicit run and reset without modifying the authored artifact. Course lecture playback remains passive and reconstructs authored stages on seek. A desktop browser test covers publishing a Code Studio artifact, experimenting and resetting, narration cues, and backward playback navigation. TypeScript and the static production export passed locally.

### Opt-in browser module updates

An entry module may export `function onStudioUpdate(nextModule)` to accept a newly compiled module in the existing preview. The current handler owns state migration and DOM updates; returning `false`, throwing, or timing out falls back to a full reload. New module top-level code executes during import, so keep it side-effect-free for updates. This is an explicit application-level accept protocol, not framework HMR or automatic state preservation. CSS updates remain separate. Desktop and mobile browser tests verify a counter retains its state across an accepted update.

## Isolated JavaScript stepping

Advanced > JS Debugger runs a selected JavaScript file in a disposable worker using
JS-Interpreter 6.0.2 (Apache-2.0). The npm distribution is vendored with its license
and notices because the existing repository lockfile fails the current pnpm
supply-chain policy for the unrelated SheetJS tarball. The original npm tarball
SHA-512 was checked against registry metadata:
`I6a360J54bx4MF81llKQ59qcP4T4b+7/8VKMiC96l/Lm4sWeNhl6zyFtj/aV9pqYKGJYyqmhIW+JYB7hV1peFQ==`.
Only the distribution source-map comment was removed.

Line breakpoints, simple literal comparison conditions, step into/over/out,
scope inspection and console output operate on actual interpreter state.
The worker is terminated on stop, file changes, timeout or panel unmount;
execution has an additional instruction limit. This is a limited interpreter
for isolated scripts, not a debugger for the DOM preview, ES modules,
TypeScript or framework applications. Live preview exceptions remain source mapped.

## Release verification checkpoint

The complete Code Studio Playwright suite against the local static production
export passed 148 tests with 6 skipped on desktop Chromium and emulated mobile
Chrome. The workspace-size check, TypeScript check and production export also
passed locally. The focused visual and responsive rerun passed 12 tests after
refreshing the affected macOS baselines. These are local results, not deployment
verification. PR #68 remains subject to hosted CI and visual checks; queued jobs
are not passing checks. Do not promote the branch until those gates complete.

At dff2afe0, both the Next server build and the explicit static export
completed locally. The exported workspace passed 12 focused desktop and
emulated-mobile browser checks covering workspace modes, visual baselines and
multi-file React. Subsequent config, JSX, HTML and module-asset changes also
passed focused compiler/service tests and typechecking. These checks do not
establish a hosted deployment or genuine Node process support.
# Production-export acceptance checkpoint

Local static export with the /Lycium base path compiled successfully. Chromium
desktop and Pixel 7 emulation ran the Playground, workspace mode and debugger
scenarios: 63 passed, one skipped, two failed on standalone export. The Classic
export omitted the implicit script; the fix was rebuilt and both failing browser
cases passed. The complete suite has not been rerun after this fix. These are
local results, not evidence of a deployed release or physical-device testing.

