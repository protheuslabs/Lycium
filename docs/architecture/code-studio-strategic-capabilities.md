# Code Studio capability assessment

## Implementation boundaries

Code Studio uses Dockview, CodeMirror, xterm.js, esbuild WASM, TypeScript language services and source-map-js. The browser project model remains authoritative. Files are stored in IndexedDB with bounded snapshots. Preview JavaScript runs in an opaque-origin sandboxed iframe. Stopping removes the iframe. A preview is a long-lived document and has no native process exit status.

The Python panel reuses the Notebook Studio's isolated Pyodide worker and frame. It runs a project entry with project files copied into the kernel filesystem, captures output, and offers explicit application of generated files. The kernel is terminated on cancellation or timeout. Python input is capped at the notebook kernel message limit, output at 64,000 characters per stream and generated artifacts at 256 KiB in total. Scientific packages are explicitly selected and downloaded from the existing CDN. Browser storage and device memory remain variable.

The agent interface is available to trusted same-page integrations through `window.lyciumCodeStudio`. The manifest lists input/output contracts and permissions. Grants are project-scoped and session-local. Preview execution requires both execution and network grants because arbitrary preview code can request external resources. The opaque iframe prevents same-origin access to Lycium storage. This interface is not a public server endpoint or a security boundary against hostile same-origin scripts. User-controlled exports and publishing remain explicit actions.

Project tests run a limited local JS/TS harness in a separate opaque iframe with a restrictive content policy. The harness supports `test(name, fn)` and `assert.equal`, asynchronous test functions, bounded results, cancellation and a timeout. It does not implement Jest, Vitest, Node APIs or package installation. Browser content policies and iframe teardown do not provide hard CPU or memory quotas. A busy browser thread can delay timers.

## Open-source decisions

Reviewed 2026-12-17. Existing decisions and pinned revisions are recorded in [Code Studio metadata](../tools/metadata/code-playground.md).

| Option | Feasibility and decision |
| --- | --- |
| [VS Code](https://github.com/microsoft/vscode), [Theia](https://github.com/eclipse-theia/theia), [Zed](https://github.com/zed-industries/zed), [IntelliJ](https://github.com/JetBrains/intellij-community) | Full IDEs offer mature editing and extension systems. VS Code is MIT, Theia EPL-2.0. Zed and IntelliJ have component-specific terms. Existing workbench integration avoids replacing the application shell. Native IDE services and extensions do not transfer directly to a static browser. |
| [JupyterLab](https://github.com/jupyterlab/jupyterlab) | BSD-3-Clause. Existing Notebook kernel integration supplies the useful execution boundary. A full Jupyter server and extension host would add deployment requirements. |
| [Replit](https://replit.com/), [StackBlitz](https://stackblitz.com/), [CodeSandbox](https://codesandbox.io/) | Hosted execution and collaboration are useful reference workflows. Commercial service terms and hosting differ from the static deployment. No hosted execution backend adopted. |
| [WebContainers](https://webcontainers.io/guides/configuring-headers) | Browser support and isolation requirements vary. SharedArrayBuffer configurations generally require cross-origin isolation headers, which a GitHub Pages static deployment cannot configure as response headers. Review [commercial terms](https://webcontainers.io/usage) before adoption. No native Node process claim. |
| [ZenFS](https://github.com/zen-fs/core), [OPFS](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system) | ZenFS advertises LGPL-3.0. OPFS has browser-specific availability and quota behavior. Existing IndexedDB projects remain sufficient for the bounded preview workload. Evaluate larger binary projects before migrating storage. |
| [Pyodide](https://github.com/pyodide/pyodide) | MPL-2.0. Reuse the pinned Notebook integration and opaque worker frame. Runtime and package downloads cost bandwidth and memory. Native system calls and arbitrary PyPI wheels are unavailable. |
| [esbuild](https://esbuild.github.io/api/), [SWC](https://github.com/swc-project/swc), [TypeScript](https://github.com/microsoft/TypeScript) | Existing esbuild WASM and TypeScript services cover the current browser compiler and editor needs. No second compiler adopted. |
| [CodeMirror](https://codemirror.net/), [Monaco](https://github.com/microsoft/monaco-editor), [xterm.js](https://github.com/xtermjs/xterm.js) | Existing CodeMirror and xterm MIT integrations cover editor and terminal rendering. Monaco is MIT and remains an alternative with different worker integration costs. |
| [isomorphic-git](https://isomorphic-git.org/), [WASI](https://github.com/WebAssembly/WASI), [Wasmtime](https://wasmtime.dev/) | Git operations and WASI runtimes need specific filesystem, network and host interfaces. Wasmtime is Apache-2.0 with LLVM exceptions. No Git installation or generic WASI runtime is claimed. |
| [Model Context Protocol](https://modelcontextprotocol.io/) | Structured tool contracts and explicit permissions inform the local interface. No unauthenticated MCP server is exposed. |

[GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) and [browser storage quotas](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) constrain deployment. The application uses static assets and browser-local storage. CDN dependencies remain subject to availability and supply-chain risks.

## Verification and remaining work

The Runtime panel now reports live secure-context, isolation, shared-memory,
worker and storage feature availability. The read-scoped `runtimeEnvironment`
agent operation returns the same observations. Passing prerequisite checks does
not establish Node compatibility or grant a runtime license. WebContainers
requires COOP/COEP headers and SharedArrayBuffer; its [commercial terms](https://webcontainers.io/enterprise)
allow prototypes but require a license for commercial production. Its
[browser support](https://webcontainers.io/guides/browser-support) varies by engine.
No WebContainer SDK is loaded or production runtime enabled. A separately
authorized prototype should test actual npm install, dev server, cancellation,
port forwarding, resource limits and cleanup on an isolated origin before any
deployment decision.

The deterministic suite covers path traversal, recursive transfers, binary preservation, execution history, permission denial and Python project artifact handling. Browser workflows cover multifile React compilation, preview stop/restart, Python execution and artifact application, agent corrections and snapshots. The project test harness is also exercised through the agent interface.

Further work includes package integrity locking, source-level breakpoint debugging, full language-service package declarations, larger-project persistence benchmarks, stronger resource isolation, and structured Python unittest reporting. Native processes, OS privileges, kernel isolation, package lifecycle scripts and arbitrary device access remain outside the browser runtime.

## Classic Playground

The [Classic Playground](code-studio-classic-playground.md) reuses the Code Studio project, editor, compiler and sandbox. Its local preprocessing, resource configuration and portable exports are application capabilities. Browser-local project storage and CDN package resolution do not provide hosted collaboration or npm processes.

## Instructional work

Editable version 2 artifacts can opt into device-local learner saves. Restoration only changes contents of existing source files; it cannot change permissions or runtime configuration. Reset restores the authored source. A content-derived namespace separates revisions. Browser storage is not a cross-device or authenticated learner record and may be unavailable or evicted.
