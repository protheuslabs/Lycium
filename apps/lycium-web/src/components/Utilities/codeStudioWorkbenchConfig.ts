import type { WorkbenchPanelDefinition, WorkbenchPreset } from "../../runtime/workbenchModel";

export const CODE_STUDIO_PANEL_DEFINITIONS: WorkbenchPanelDefinition[] = [
  { id: "editor", title: "Editor", description: "Edit source files with CodeMirror and language intelligence.", keywords: ["code", "source", "typescript", "html", "css"], multiple: true },
  { id: "preview", title: "Preview", description: "Run and inspect the isolated application preview.", keywords: ["run", "browser", "application"] },
  { id: "explorer", title: "Explorer", description: "Browse, organize, create, and import project files.", keywords: ["files", "folders"] },
  { id: "search", title: "Project Search", description: "Search and replace across project files.", keywords: ["find", "replace"] },
  { id: "dependencies", title: "Dependencies", description: "View and manage the preview package import map.", keywords: ["packages", "npm"] },
  { id: "history", title: "Project History", description: "Compare and restore saved project snapshots.", keywords: ["versions", "snapshots", "diff"] },
  { id: "git", title: "Local Git", description: "Stage and commit browser-local project files.", keywords: ["git", "version control", "commit"] },
  { id: "debug-console", title: "Debug Console", description: "Inspect preview logs and evaluate JavaScript in the preview.", keywords: ["console", "logs", "repl"] },
  { id: "step-debugger", title: "JS Step Debugger", description: "Step through isolated single-file JavaScript with breakpoints and scope inspection.", keywords: ["debug", "breakpoint", "javascript"] },
  { id: "build-output", title: "Build Output", description: "Review compiler and preview build messages separately from runtime logs.", keywords: ["compile", "errors", "output"] },
  { id: "problems", title: "Problems", description: "Review syntax, module, type, and runtime diagnostics.", keywords: ["errors", "warnings", "diagnostics"] },
  { id: "network", title: "Network Inspector", description: "Review network requests observed by the sandboxed preview.", keywords: ["fetch", "xhr", "requests"] },
  { id: "dom-inspector", title: "DOM Inspector", description: "Inspect a selected preview element and its computed styles.", keywords: ["elements", "css", "inspect"] },
  { id: "diff-review", title: "Change Review", description: "Review and accept proposed project file changes.", keywords: ["diff", "review", "agent"] },
  { id: "settings", title: "Project Settings", description: "Configure editor, preview, and project options.", keywords: ["preferences", "runtime"] },
  { id: "tests", title: "Project Tests", description: "Run local JavaScript and TypeScript tests in isolation.", keywords: ["test", "assert", "validation"] },
  { id: "python", title: "Python Runtime", description: "Run Python projects and inspect generated files using the isolated Notebook kernel.", keywords: ["python", "science", "pyodide"] },
  { id: "terminal", title: "Terminal", description: "Run safe file commands against this project's browser filesystem.", keywords: ["shell", "command", "filesystem"], multiple: true },
];

export const CODE_STUDIO_WORKBENCH_PRESETS: WorkbenchPreset[] = [
  {
    id: "default-development",
    label: "Default development",
    placements: [
      { id: "cs-editor", type: "editor", title: "Editor" },
      { id: "cs-explorer", type: "explorer", title: "Explorer", direction: "left", referencePanelId: "cs-editor" },
      { id: "cs-preview", type: "preview", title: "Preview", direction: "right", referencePanelId: "cs-editor" },
      { id: "cs-debug-console", type: "debug-console", title: "Debug Console", direction: "below", referencePanelId: "cs-preview" },
      { id: "cs-build-output", type: "build-output", title: "Build Output", direction: "below", referencePanelId: "cs-debug-console" },
    ],
  },
  {
    id: "code-focused",
    label: "Code focused",
    placements: [
      { id: "cs-editor", type: "editor", title: "Editor" },
      { id: "cs-explorer", type: "explorer", title: "Explorer", direction: "left", referencePanelId: "cs-editor" },
      { id: "cs-editor-2", type: "editor", title: "Editor 2", direction: "right", referencePanelId: "cs-editor" },
    ],
  },
  {
    id: "debugging",
    label: "Debugging",
    placements: [
      { id: "cs-editor", type: "editor", title: "Editor" },
      { id: "cs-explorer", type: "explorer", title: "Explorer", direction: "left", referencePanelId: "cs-editor" },
      { id: "cs-preview", type: "preview", title: "Preview", direction: "right", referencePanelId: "cs-editor" },
      { id: "cs-problems", type: "problems", title: "Problems", direction: "below", referencePanelId: "cs-editor" },
      { id: "cs-debug-console", type: "debug-console", title: "Debug Console", direction: "below", referencePanelId: "cs-preview" },
      { id: "cs-build-output", type: "build-output", title: "Build Output", direction: "below", referencePanelId: "cs-debug-console" },
    ],
  },
  {
    id: "preview-focused",
    label: "Preview focused",
    placements: [
      { id: "cs-preview", type: "preview", title: "Preview" },
      { id: "cs-explorer", type: "explorer", title: "Explorer", direction: "left", referencePanelId: "cs-preview" },
      { id: "cs-editor", type: "editor", title: "Editor", direction: "below", referencePanelId: "cs-preview" },
      { id: "cs-debug-console", type: "debug-console", title: "Debug Console", direction: "below", referencePanelId: "cs-editor" },
    ],
  },
  {
    id: "multiple-editors",
    label: "Multiple editors",
    placements: [
      { id: "cs-editor", type: "editor", title: "Editor A" },
      { id: "cs-explorer", type: "explorer", title: "Explorer", direction: "left", referencePanelId: "cs-editor" },
      { id: "cs-editor-2", type: "editor", title: "Editor B", direction: "right", referencePanelId: "cs-editor" },
      { id: "cs-preview", type: "preview", title: "Preview", direction: "below", referencePanelId: "cs-editor" },
    ],
  },
];

export const DEFAULT_CODE_STUDIO_WORKBENCH_PRESET = "default-development";
