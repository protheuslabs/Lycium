"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AlignLeft, Bug, Command, Copy, Download, ExternalLink, FileCode2, FileJson, FileText, Folder, FolderDown, History, Maximize2, Minimize2, Monitor, MoreHorizontal, MoreVertical, Network, PanelLeft, Pencil, Play, Plus, RefreshCw, ScanSearch, Search, Settings, Share2, Smartphone, Square, Tablet, Trash2, Upload } from "lucide-react";
import { strFromU8 } from "fflate";
import { studioArchive } from "../../runtime/codeStudioExport";
import { readCodeArchive } from "./codeStudioArchive";
import { loadProjectSnapshots, loadSandboxProjects, saveProjectSnapshot, saveSandboxProjects, type SandboxSnapshot } from "./codePlaygroundStorage";
import "./codePlayground.css";
import { CodeStudioEditor } from "./CodeStudioEditor";
import { CodeStudioPlayground } from "./CodeStudioPlayground";
import { CodeStudioGitPanel } from "./CodeStudioGitPanel";
import { playgroundConfig, preparePlaygroundProject } from "./playgroundPipeline";
import { CodeStudioCompiledSource } from "./CodeStudioCompiledSource";
import { buildPlaygroundExport } from "./playgroundExport";
import { createCodeStudioArtifact } from "./codeStudioArtifact";
import { importPlayground } from "./playgroundImport";
import { CodeStudioDiffReview } from "./CodeStudioDiffReview";
import { CODE_STUDIO_AGENT_MANIFEST, AGENT_PERMISSIONS, CodeStudioAgent, type AgentReply } from "../../runtime/codeStudioAgent";
import { CodeStudioExecutionHistory, type CodeStudioExecution } from "../../runtime/codeStudioExecutions";
import { transferProjectPath, projectPath, createProjectDirectory, writeProjectText, editProjectSelection } from "../../runtime/codeStudioFilesystem";
import { inspectProjectAssets, moveReferencedAsset, removeUnreferencedAsset } from "../../runtime/codeStudioAssets";
import { CODE_STUDIO_CAPABILITIES, MAX_PREVIEW_SESSION_MS, MAX_PREVIEW_SOURCE_BYTES } from "./codeStudioCapabilities";
import { analyzeProjectImports, type ProjectLanguageDiagnostic } from "./codeStudioLanguageIntelligence";
import { analyzeCodeStudioProject, findCodeStudioDefinition, queryCodeStudioLanguage } from "./codeStudioTypecheckClient";
import { studioLanguageFiles } from "../../runtime/codeStudioBrowserPackages";
import type { TypeScriptDiagnostic, StudioLanguageQuery, StudioLanguageResult } from "./codeStudioTypeScriptService";
import { browserPathForRoute } from "../../utils/courseRouting";
import { publishArtifact } from "../../runtime/artifactHandoff";
import { buildCodeStudioLectureDemo } from "../../runtime/codeStudioLectureDemo";
import { compileSandboxProject, mapCompiledSourceLocation } from "./codePlaygroundCompiler";
import type { StudioBuildGraph } from "./codePlaygroundCompiler";
import { studioStackFrames } from "../../runtime/codeStudioStack";
const DockableWorkbench = dynamic(() => import("../Workbench/DockableWorkbench").then(module => module.DockableWorkbench), {
  loading: () => <div role="status">Loading advanced workspace…</div>,
});
import { CODE_STUDIO_PANEL_DEFINITIONS, CODE_STUDIO_WORKBENCH_PRESETS, DEFAULT_CODE_STUDIO_WORKBENCH_PRESET } from "./codeStudioWorkbenchConfig";
import { inspectStudioDependencies } from "../../runtime/codeStudioDependencies";
import { runStudioTests } from "./codeStudioTests";
import { CodeStudioTestsPanel } from "./CodeStudioTestsPanel";
import { CodeStudioPythonPanel } from "./CodeStudioPythonPanel";
import { CodeStudioPythonAgent, type PythonAgentHandle } from "./CodeStudioPythonAgent";
import { CodeStudioAssetPreview } from "./CodeStudioAssetPreview";
import { CodeStudioTerminal } from "./CodeStudioTerminal";
import { CodeStudioEditorGroup, type EditorNavigationRequest } from "./CodeStudioEditorGroup";
import { CodeStudioDebugConsole } from "./CodeStudioDebugConsole";
import { CodeStudioBuildOutput, type BuildOutputEntry } from "./CodeStudioBuildOutput";
import { CodeStudioNetworkPanel } from "./CodeStudioNetworkPanel";
import { CodeStudioProblemsPanel, type CodeStudioProblem } from "./CodeStudioProblemsPanel";
import { PanelIconButton, PanelOverflowMenu, PanelToolbar } from "./CodeStudioPanelPrimitives";

const PREVIEW_INACTIVE_SUSPEND_MS = 10 * 60 * 1000;

function PreviewInactivityGuard({ visible, onSuspend, children }: { visible: boolean; onSuspend: () => void; children: React.ReactNode }) {
  useEffect(() => {
    if (visible) return;
    const timeout = window.setTimeout(onSuspend, PREVIEW_INACTIVE_SUSPEND_MS);
    return () => window.clearTimeout(timeout);
  }, [visible, onSuspend]);
  return <>{children}</>;
}
import {
  buildSandboxedSrcDoc,
  inferLang,
  makeProject,
  PRESETS,
  type ConsoleEntry,
  type SandboxProject,
} from "./codePlaygroundHelpers";

declare global {
  interface Window {
    lyciumCodeStudio?: {
      getCapabilities: () => typeof CODE_STUDIO_CAPABILITIES;
      getAgentManifest: () => typeof CODE_STUDIO_AGENT_MANIFEST;
      invoke: (operation: string, input: unknown) => Promise<AgentReply>;
      listProjects: () => { id: string; name: string; files: string[] }[];
      getProject: (projectId?: string) => SandboxProject | null;
      readFile: (path: string, projectId?: string) => string | null;
      proposeChanges: (changes: { path: string; content: string }[], projectId?: string) => { queuedForReview: number };
      runPreview: () => { started: boolean };
      inspectPreview: (selector?: string) => Promise<Record<string, unknown>>;
      getConsole: () => ConsoleEntry[];
      getNetworkRequests: () => { method: string; url: string; status?: number; durationMs: number; contentType?: string; error?: string; time: string }[];
      createLectureDemo: (projectId?: string, title?: string) => Promise<{ artifactId: string; title: string; stages: number }>;
    };
  }
}

function FileIcon({ name }: { name: string }) {
  const lower = name.toLowerCase();
  const color = lower.endsWith(".html") || lower.endsWith(".htm") ? "#e34c26" : lower.endsWith(".css") ? "#3b82f6" : lower.endsWith(".json") ? "#eab308" : "#a3a3a3";
  const Icon = lower.endsWith(".json") ? FileJson : /\.(html?|css|js|mjs|ts|tsx|jsx)$/.test(lower) ? FileCode2 : FileText;
  return <Icon aria-hidden="true" size={14} style={{ flex: "0 0 14px", color }} />;
}

function mimeTypeForFile(name: string) {
  const extension = name.split(".").at(-1)?.toLowerCase();
  const types: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", avif: "image/avif", svg: "image/svg+xml", mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", mp4: "video/mp4", webm: "video/webm", pdf: "application/pdf", woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", ico: "image/x-icon" };
  return types[extension ?? ""] ?? "application/octet-stream";
}

function downloadFile(file: SandboxProject["files"][number]) {
  const blob = file.content.startsWith("data:") ? null : new Blob([file.content], { type: "text/plain;charset=utf-8" });
  const url = blob ? URL.createObjectURL(blob) : file.content;
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.name.split("/").at(-1) ?? file.name;
  anchor.click();
  if (blob) window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadArchive(name: string, files: SandboxProject["files"], folderPaths: string[] = []) {
  const blob = new Blob([studioArchive(files, folderPaths)], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${name.replace(/[^a-z0-9-_]+/gi, "-") || "sandbox"}.zip`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function CodeStudioWorkspace() {
  const [projects, setProjects] = useState<SandboxProject[]>(() => [makeProject("My Sandbox", "counter")]);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [pythonAgentMounted, setPythonAgentMounted] = useState(false);
  const pythonAgent = useRef<PythonAgentHandle | null>(null);
  const pythonAgentReady = useRef<(() => void) | null>(null);
  const attachPythonAgent = useCallback((handle: PythonAgentHandle | null) => {
    pythonAgent.current = handle;
    if (handle) pythonAgentReady.current?.();
  }, []);
  const [deletedProjects, setDeletedProjects] = useState<SandboxProject[]>([]);
  const [trashLoaded, setTrashLoaded] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("lycium.code-studio.trash.v1") ?? "[]");
      if (Array.isArray(saved)) setDeletedProjects(saved.filter(p => p && typeof p.id === "string" && Array.isArray(p.files)));
    } catch { /* Ignore invalid local trash. */ }
    setTrashLoaded(true);
  }, []);
  useEffect(() => {
    if (!trashLoaded) return;
    try { localStorage.setItem("lycium.code-studio.trash.v1", JSON.stringify(deletedProjects)); }
    catch { setSaveState("error"); }
  }, [deletedProjects, trashLoaded]);
  const [saveState, setSaveState] = useState<"saving" | "saved" | "error">("saved");
  const [activeProjectId, setActiveProjectId] = useState<string>(() => projects[0].id);
  const [activeFileId, setActiveFileId] = useState("html");
  const [editorNavigation, setEditorNavigation] = useState<EditorNavigationRequest | null>(null);
  const [pendingShared, setPendingShared] = useState<SandboxProject | null>(null);
  const [showStartScreen, setShowStartScreen] = useState(false);
  const [userTemplates, setUserTemplates] = useState<SandboxProject[]>([]);
  const playgroundImportRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    try { setUserTemplates(JSON.parse(localStorage.getItem("lycium.code-studio.templates.v1") ?? "[]")); } catch { /* no saved templates */ }
  }, []);
  const [readOnlySharePreview, setReadOnlySharePreview] = useState<{ srcDoc: string; blobUrls: string[]; name: string } | null>(null);
  const [undoProject, setUndoProject] = useState<SandboxProject | null>(null);
  const [tabConflict, setTabConflict] = useState<{ current: SandboxProject; incoming: SandboxProject | null } | null>(null);
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickOpenQuery, setQuickOpenQuery] = useState("");
  const [quickOpenMode, setQuickOpenMode] = useState<"files" | "commands">("files");
  const [quickOpenIndex, setQuickOpenIndex] = useState(0);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [replaceQuery, setReplaceQuery] = useState("");
  const [searchCaseSensitive, setSearchCaseSensitive] = useState(false);
  const [searchRegex, setSearchRegex] = useState(false);
  const [searchSelection, setSearchSelection] = useState<{ from: number; to: number; id: number }>();
  const [showCompiledSource, setShowCompiledSource] = useState(false);
  const [showProjectMenu, setShowProjectMenu] = useState(false);
  const [embedView, setEmbedView] = useState<"split" | "editor" | "results">("split");
  const [embedReadOnly, setEmbedReadOnly] = useState(true);
  const [embedSaveWork, setEmbedSaveWork] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [snapshots, setSnapshots] = useState<SandboxSnapshot[]>([]);
  const [compareSnapshotId, setCompareSnapshotId] = useState<string | null>(null);
  const [autoRun, setAutoRun] = useState(true);
  const [playgroundMode, setPlaygroundMode] = useState(true);
  const [selectedPaths, setSelectedPaths] = useState<string[]>([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const [modeLoaded, setModeLoaded] = useState(false);
  const [autoSave, setAutoSave] = useState(true);
  const [formatOnSave, setFormatOnSave] = useState(false);
  const [debounceMs, setDebounceMs] = useState(400);
  const [wordWrap, setWordWrap] = useState(true);
  const [fontSize, setFontSize] = useState(13);
  const [indentSize, setIndentSize] = useState(2);
  const [editorTheme, setEditorTheme] = useState<"dark" | "light">("dark");
  const lastPreviewProject = useRef<SandboxProject | null>(null);
  useEffect(() => {
    try {
      const prefs = JSON.parse(localStorage.getItem("lycium.code-studio.playground.preferences.v1") ?? "{}");
      const requestedMode = new URLSearchParams(window.location.search).get("workspace");
      if (requestedMode === "ide" || (requestedMode !== "playground" && prefs.mode === "ide")) setPlaygroundMode(false);
      if (typeof prefs.autoSave === "boolean") setAutoSave(prefs.autoSave);
      if (typeof prefs.formatOnSave === "boolean") setFormatOnSave(prefs.formatOnSave);
      if (typeof prefs.debounceMs === "number") setDebounceMs(Math.max(100, Math.min(5000, prefs.debounceMs)));
      if (typeof prefs.wordWrap === "boolean") setWordWrap(prefs.wordWrap);
      if ([12, 13, 14, 16].includes(prefs.fontSize)) setFontSize(prefs.fontSize);
      if ([2, 4, 8].includes(prefs.indentSize)) setIndentSize(prefs.indentSize);
      if (prefs.editorTheme === "light" || prefs.editorTheme === "dark") setEditorTheme(prefs.editorTheme);
    } catch { /* use defaults */ }
    setModeLoaded(true);
  }, []);
  useEffect(() => {
    if (modeLoaded) localStorage.setItem("lycium.code-studio.playground.preferences.v1", JSON.stringify({ mode: playgroundMode ? "playground" : "ide", autoSave, debounceMs, formatOnSave, wordWrap, fontSize, indentSize, editorTheme }));
  }, [modeLoaded, playgroundMode, autoSave, debounceMs, formatOnSave, wordWrap, fontSize, indentSize, editorTheme]);
  const [clearOnRun, setClearOnRun] = useState(true);
  const [formatRequest, setFormatRequest] = useState(0);
  const [formatRequestFileId, setFormatRequestFileId] = useState<string | null>(null);
  const [formatStatus, setFormatStatus] = useState("");
  const [viewport, setViewport] = useState<"100%" | "768px" | "375px">("100%");
  const [previewDark, setPreviewDark] = useState(false);
  const [logs, setLogs] = useState<ConsoleEntry[]>([]);
  const [previewError, setPreviewError] = useState("");
  const [buildOutput, setBuildOutput] = useState<BuildOutputEntry[]>([]);
  const [buildState, setBuildState] = useState<"building" | "complete" | "failed" | "idle">("idle");
  const [selectedBuildEntries, setSelectedBuildEntries] = useState<string[]>([]);
  const [entryBuildResults, setEntryBuildResults] = useState<{ entry: string; status: string; durationMs: number; diagnostics: string[] }[]>([]);
  const [buildingEntries, setBuildingEntries] = useState(false);
  const [inspectedBuildGraph, setInspectedBuildGraph] = useState<StudioBuildGraph | null>(null);
  const [resourceStates, setResourceStates] = useState<Record<string,string>>({});
  const [networkEntries, setNetworkEntries] = useState<{ method: string; url: string; status?: number; durationMs: number; contentType?: string; error?: string; time: string }[]>([]);
  const [performanceEntries, setPerformanceEntries] = useState<{ metric: string; name: string; durationMs: number; startMs: number }[]>([]);
  const [inspectionMode, setInspectionMode] = useState(false);
  const [inspectionResult, setInspectionResult] = useState<Record<string, unknown> | null>(null);
  const [showCapabilities, setShowCapabilities] = useState(false);
  const agent = useRef(new CodeStudioAgent());
  const [, setAgentRevision] = useState(0);
  const publishDemoRef = useRef<((projectId?: string, title?: string) => Promise<{ artifactId: string; title: string; stages: number }>) | null>(null);
  const [lectureDemoStatus, setLectureDemoStatus] = useState("");
  const [pendingReview, setPendingReview] = useState<{ projectId: string; changes: { path: string; before: string; after: string }[] } | null>(null);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [syntaxDiagnostics, setSyntaxDiagnostics] = useState<{ fileId: string; fileName: string; line: number; message: string }[]>([]);
  const [projectDiagnostics, setProjectDiagnostics] = useState<ProjectLanguageDiagnostic[]>([]);
  const [typeDiagnostics, setTypeDiagnostics] = useState<TypeScriptDiagnostic[]>([]);
  const [languageLocations, setLanguageLocations] = useState<NonNullable<StudioLanguageResult["locations"]>>([]);
  const [languageServiceError, setLanguageServiceError] = useState("");
  const [previewFullscreen, setPreviewFullscreen] = useState(false);
  const [runKey, setRunKey] = useState(0);
  const [runProject, setRunProject] = useState<SandboxProject | null>(() => projects[0]);
  const [previewStopped, setPreviewStoppedState] = useState(false);
  const executionHistory = useRef(new CodeStudioExecutionHistory(MAX_PREVIEW_SESSION_MS, MAX_PREVIEW_SOURCE_BYTES));
  const executionId = useRef("");
  const [executions, setExecutions] = useState<CodeStudioExecution[]>([]);
  const refreshExecutions = useCallback(() => setExecutions(executionHistory.current.list()), []);
  const setPreviewStopped = useCallback((stopped: boolean, reason = "user stopped") => {
    if (stopped) { executionHistory.current.stop(reason); refreshExecutions(); }
    setPreviewStoppedState(stopped);
  }, [refreshExecutions]);
  const [srcDoc, setSrcDoc] = useState("about:blank");
  const [blobUrls, setBlobUrls] = useState<string[]>([]);
  const [previewPath, setPreviewPath] = useState("/");
  const [shared, setShared] = useState(false);
  const [openFileActionsId, setOpenFileActionsId] = useState<string | null>(null);
  const [creatingFile, setCreatingFile] = useState(false);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [newFileName, setNewFileName] = useState("");
  const [newFolderName, setNewFolderName] = useState("");
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
  const [addingPkg, setAddingPkg] = useState(false);
  const [packageResolution, setPackageResolution] = useState("");
  const [resolvingPackages, setResolvingPackages] = useState(false);
  const [packageSearch, setPackageSearch] = useState("");
  const [packageResults, setPackageResults] = useState<Awaited<ReturnType<typeof import("../../runtime/codeStudioBrowserPackages").discoverBrowserPackages>>>([]);
  const [newPkgName, setNewPkgName] = useState("");
  const [dragOverFolder, setDragOverFolder] = useState<string | null>(null);
  const [cursor, setCursor] = useState({ ln: 1, col: 1 });
  const [sessionToken] = useState(() => crypto.randomUUID());
  const projectsRef = useRef(projects);
  const remoteProjectsRef = useRef<string | null>(null);
  const knownProjectsRef = useRef(new Map<string, SandboxProject | null>());
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);
  const fileUploadRef = useRef<HTMLInputElement>(null);
  const folderUploadRef = useRef<HTMLInputElement>(null);
  const archiveUploadRef = useRef<HTMLInputElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const fileActionsRef = useRef<HTMLDivElement>(null);
  const activeEditorInstanceRef = useRef<string | null>(null);
  const editorInstancesRef = useRef(new Set<string>());
  const editorNavigationSequenceRef = useRef(0);
  const runtimeLimitRef = useRef<number | null>(null);
  const previewSourceMapRef = useRef<string | undefined>(undefined);
  const inspectionRequestsRef = useRef(new Map<string, (result: Record<string, unknown>) => void>());
  const agentRuntimeRef = useRef({ activeProjectId, logs, networkEntries });
  projectsRef.current = projects;
  agentRuntimeRef.current = { activeProjectId, logs, networkEntries };

  useEffect(() => {
    if (!openFileActionsId) return;
    const closeOutside = (event: PointerEvent) => {
      if (!fileActionsRef.current?.contains(event.target as Node)) setOpenFileActionsId(null);
    };
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpenFileActionsId(null);
      fileActionsRef.current?.querySelector<HTMLButtonElement>(".cp-file-actions-trigger")?.focus();
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [openFileActionsId]);

  useEffect(() => {
    const api = {
      getCapabilities: () => CODE_STUDIO_CAPABILITIES,
      listProjects: () => projectsRef.current.map(({ id, name, files }) => ({ id, name, files: files.map(({ name: path }) => path) })),
      getProject: (projectId?: string) => projectsRef.current.find((project) => project.id === (projectId ?? agentRuntimeRef.current.activeProjectId)) ?? null,
      readFile: (path: string, projectId?: string) => projectsRef.current.find((project) => project.id === (projectId ?? agentRuntimeRef.current.activeProjectId))?.files.find((file) => file.name === path)?.content ?? null,
      proposeChanges: (changes: { path: string; content: string }[], projectId?: string) => {
        projectId ??= agentRuntimeRef.current.activeProjectId;
        const project = projectsRef.current.find((candidate) => candidate.id === projectId);
        if (!project) throw new Error("Project not found.");
        if (changes.some((change) => !change.path.trim() || change.path.startsWith("/") || change.path.split(/[\\/]/).includes(".."))) throw new Error("Proposed paths must stay inside the project.");
        if (new Set(changes.map((change) => change.path)).size !== changes.length) throw new Error("A proposal cannot contain the same path more than once.");
        if (changes.some((change) => change.content.length > MAX_PREVIEW_SOURCE_BYTES)) throw new Error("A proposed file exceeds the 2 MiB source limit.");
        setReviewIndex(0);
        setPendingReview({ projectId, changes: changes.map(({ path, content }) => ({ path, before: project.files.find((file) => file.name === path)?.content ?? "", after: content })) });
        window.dispatchEvent(new CustomEvent("lycium-workbench-open-panel", { detail: "diff-review" }));
        return { queuedForReview: changes.length };
      },
      runPreview: () => { const project = projectsRef.current.find((candidate) => candidate.id === agentRuntimeRef.current.activeProjectId) ?? null; if (project) { setLogs([]); setRunProject(project); setPreviewStopped(false); setRunKey((key) => key + 1); } return { started: Boolean(project) }; },
      inspectPreview: (selector?: string) => new Promise<Record<string, unknown>>((resolve, reject) => {
        const requestId = crypto.randomUUID();
        const timeout = window.setTimeout(() => { inspectionRequestsRef.current.delete(requestId); reject(new Error("Preview inspection timed out.")); }, 5000);
        inspectionRequestsRef.current.set(requestId, (result) => { window.clearTimeout(timeout); resolve(result); });
        iframeRef.current?.contentWindow?.postMessage({ type: "lycium-preview-inspect", token: sessionToken, requestId, selector }, "*");
      }),
      getConsole: () => [...agentRuntimeRef.current.logs],
      getNetworkRequests: () => [...agentRuntimeRef.current.networkEntries],
      createLectureDemo: async (projectId?: string, title?: string) => {
        const project = projectsRef.current.find((candidate) => candidate.id === (projectId ?? agentRuntimeRef.current.activeProjectId));
        if (!project) throw new Error("Project not found.");
        await saveProjectSnapshot(project);
        const snapshots = await loadProjectSnapshots(project.id);
        const payload = buildCodeStudioLectureDemo(project, snapshots);
        const artifact = await publishArtifact({
          type: "code-studio-demo",
          title: title?.trim() || project.name,
          description: `Versioned code changes for ${project.name}. Insert this artifact into a Slideshow and attach steps to lecture sentences.`,
          payload,
          provenance: { applicationId: "code-playground", operation: "publish-lecture-demo" },
          sourceRef: { applicationId: "code-playground", artifactId: project.id, revision: String(snapshots[0]?.createdAt ?? Date.now()) },
        });
        setLectureDemoStatus(`Saved ${artifact.title} · ${payload.stages.length} steps · ${artifact.id.slice(0, 8)}`);
        return { artifactId: artifact.id, title: artifact.title, stages: payload.stages.length };
      },
    };
    publishDemoRef.current = api.createLectureDemo;
    const activeId = () => agentRuntimeRef.current.activeProjectId;
    const requirePermission = (permissions: Parameters<CodeStudioAgent["authorize"]>[1], requestedId = activeId()) => {
      if (requestedId !== activeId() || !agent.current.authorize(activeId(), permissions)) throw new Error("Permission denied for this project.");
    };
    const currentProject = () => {
      const project = projectsRef.current.find(item => item.id === activeId());
      if (!project) throw new Error("Project not found.");
      return project;
    };
    const updateProjectFromAgent = (project: SandboxProject) => {
      const next = projectsRef.current.map(item => item.id === project.id ? project : item);
      projectsRef.current = next;
      setProjects(next);
    };
    let activeTest: AbortController | null = null;
    const exposed = {
      getCapabilities: api.getCapabilities,
      getAgentManifest: () => structuredClone(CODE_STUDIO_AGENT_MANIFEST),
      invoke: async (operation: string, input: unknown) => {
        try {
          return await agent.current.invoke(operation, input, {
            project: currentProject, update: updateProjectFromAgent,
            git: async (operation, args) => {
              const project = currentProject();
              const repo = await (await import("../../runtime/codeStudioGit")).openStudioGit(project);
              if (activeId() !== project.id) throw new Error("Active project changed.");
              if (operation === "gitStatus") return { branch: await repo.currentBranch(), rows: await repo.status() };
              if (operation === "gitStage") {
                const paths = args.paths as string[];
                await repo.sync(project); await repo.stage(paths); return { paths };
              }
              return { oid: await repo.commit(args.message as string, { name: args.name as string, email: args.email as string }) };
            },
            baseline: () => {
              const saved = knownProjectsRef.current.get(activeId());
              if (!saved) throw new Error("Save the project to establish a comparison baseline.");
              return saved;
            },
            run: () => { api.runPreview(); },
            diagnostics: () => analyzeCodeStudioProject(currentProject().files, browserPathForRoute("/code-studio/typescript-libs.json")),
            python: async (path, test, signal) => {
              const projectId = currentProject().id;
              if (!pythonAgent.current) {
                if (pythonAgentReady.current) throw new Error("Python kernel is starting.");
                await new Promise<void>((resolve, reject) => {
                  const abort = () => { pythonAgentReady.current = null; reject(new Error("Python execution cancelled.")); };
                  signal.addEventListener("abort", abort, { once: true });
                  pythonAgentReady.current = () => { signal.removeEventListener("abort", abort); pythonAgentReady.current = null; resolve(); };
                  setPythonAgentMounted(true);
                  if (signal.aborted) abort();
                });
              }
              signal.throwIfAborted();
              if (currentProject().id !== projectId || !agent.current.authorize(projectId, ["execute", "network"])) throw new Error("Python access changed.");
              return pythonAgent.current!.run(currentProject(), path, test, signal);
            },
            test: async (path, id, signal) => {
              if (activeTest) throw new Error("A test execution is already active.");
              const controller = new AbortController(); activeTest = controller;
              const abort = () => controller.abort();
              if (signal?.aborted) controller.abort(); else signal?.addEventListener("abort", abort, { once: true });
              try { return await runStudioTests(currentProject(), path, controller.signal, id); }
              finally { signal?.removeEventListener("abort", abort); if (activeTest === controller) activeTest = null; }
            },
            stop: () => { activeTest?.abort(); setPreviewStopped(true, "agent stopped"); },
            executions: () => executionHistory.current.list().filter(item => item.projectId === activeId()),
            snapshot: async () => { await saveProjectSnapshot(currentProject()); return { saved: true }; },
            snapshots: async () => (await loadProjectSnapshots(activeId())).map(({ id, createdAt }) => ({ id, createdAt })),
            restore: async (id) => {
              const projectId = activeId();
              const snapshot = (await loadProjectSnapshots(projectId)).find(item => item.id === id);
              if (!snapshot || activeId() !== projectId) throw new Error("Snapshot unavailable.");
              updateProjectFromAgent(structuredClone(snapshot.project)); return { restored: id };
            },
          });
        } finally { setAgentRevision(value => value + 1); }
      },
      listProjects: () => { requirePermission(["read"]); return api.listProjects().filter(project => project.id === activeId()); },
      getProject: (id?: string) => { requirePermission(["read"], id); return structuredClone(currentProject()); },
      readFile: (path: string, id?: string) => { requirePermission(["read"], id); return api.readFile(path, id); },
      proposeChanges: (changes: { path: string; content: string }[], id?: string) => { requirePermission(["write"], id); return api.proposeChanges(changes, id); },
      runPreview: () => { requirePermission(["execute", "network"]); return api.runPreview(); },
      inspectPreview: (selector?: string) => { requirePermission(["read"]); return api.inspectPreview(selector); },
      getConsole: () => { requirePermission(["read"]); return api.getConsole(); },
      getNetworkRequests: () => { requirePermission(["read"]); return api.getNetworkRequests(); },
      createLectureDemo: async (id?: string, title?: string) => { requirePermission(["write", "export"], id); return api.createLectureDemo(id, title); },
    };
    window.lyciumCodeStudio = exposed;
    return () => { activeTest?.abort(); if (window.lyciumCodeStudio === exposed) delete window.lyciumCodeStudio; publishDemoRef.current = null; };
  }, [sessionToken]);

  useEffect(() => {
    void (async () => {
      let hasSavedProjects = false;
      try {
        const saved = await loadSandboxProjects();
        hasSavedProjects = Boolean(saved?.length);
        if (saved?.length) {
          for (const project of saved) knownProjectsRef.current.set(project.id, structuredClone(project));
          setProjects(saved);
          const lastId = localStorage.getItem("lycium.code-studio.active-project.v1");
          const restored = saved.find(project => project.id === lastId) ?? saved[0];
          setActiveProjectId(restored.id);
          setActiveFileId(restored.files[0]?.id ?? "html");
          setRunProject(restored);
        }
      } catch {
        setSaveState("error");
      }
      const hash = window.location.hash;
      if (hash.startsWith("#code=")) {
        try {
          const decoded: unknown = JSON.parse(decodeURIComponent(atob(hash.slice(6))));
          const candidate: Partial<SandboxProject> | undefined = Array.isArray(decoded) ? { files: decoded, packages: [] } : (decoded as { version?: number; project?: Partial<SandboxProject> }).version === 1 ? (decoded as { project?: Partial<SandboxProject> }).project : undefined;
          if (candidate && Array.isArray(candidate.files) && candidate.files.length && candidate.files.every(f => typeof f.name === "string" && typeof f.content === "string" && ["html", "css", "js"].includes(f.lang))) {
            setPendingShared({ ...candidate, id: crypto.randomUUID(), name: candidate.name || "Shared Sandbox", files: candidate.files, packages: Array.isArray(candidate.packages) ? candidate.packages : [] });
          } else setLectureDemoStatus("This shared project is invalid.");
        } catch { setLectureDemoStatus("This shared project link could not be read."); }
      }
      if (!hasSavedProjects && !hash.startsWith("#code=")) setShowStartScreen(false);
      setProjectsLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (projectsLoaded) localStorage.setItem("lycium.code-studio.active-project.v1", activeProjectId);
  }, [projectsLoaded, activeProjectId]);

  useEffect(() => {
    if (!projectsLoaded || !("BroadcastChannel" in window)) return;
    const channel = new BroadcastChannel("lycium-code-studio-projects");
    broadcastChannelRef.current = channel;
    channel.onmessage = (event: MessageEvent<unknown>) => {
      if (!Array.isArray(event.data)) return;
      const incoming = event.data as SandboxProject[];
      const merged = [...projectsRef.current];
      let nextConflict: { current: SandboxProject; incoming: SandboxProject | null } | null = null;
      for (const remoteProject of incoming) {
        const localIndex = merged.findIndex((project) => project.id === remoteProject.id);
        const localProject = localIndex >= 0 ? merged[localIndex] : undefined;
        const knownProject = knownProjectsRef.current.get(remoteProject.id);
        const localChanged = Boolean(localProject && knownProject && JSON.stringify(localProject) !== JSON.stringify(knownProject));
        const remoteChanged = !knownProject || JSON.stringify(remoteProject) !== JSON.stringify(knownProject);
        if (localProject && localChanged && remoteChanged && JSON.stringify(localProject) !== JSON.stringify(remoteProject)) {
          nextConflict ??= { current: localProject, incoming: remoteProject };
          knownProjectsRef.current.set(remoteProject.id, remoteProject);
          continue;
        }
        if (localIndex >= 0 && remoteChanged) merged[localIndex] = remoteProject;
        else if (localIndex < 0) merged.push(remoteProject);
        knownProjectsRef.current.set(remoteProject.id, remoteProject);
      }
      const incomingIds = new Set(incoming.map((project) => project.id));
      for (let index = merged.length - 1; index >= 0; index -= 1) {
        const localProject = merged[index];
        if (incomingIds.has(localProject.id)) continue;
        const knownProject = knownProjectsRef.current.get(localProject.id);
        if (!knownProject) continue;
        if (JSON.stringify(localProject) !== JSON.stringify(knownProject)) nextConflict ??= { current: localProject, incoming: null };
        else merged.splice(index, 1);
        knownProjectsRef.current.set(localProject.id, null);
      }
      if (nextConflict) setTabConflict(nextConflict);
      const mergedJson = JSON.stringify(merged);
      if (mergedJson === JSON.stringify(projectsRef.current)) return;
      remoteProjectsRef.current = mergedJson;
      setProjects(merged);
      if (merged[0]) setActiveProjectId((current) => merged.some((project) => project.id === current) ? current : merged[0].id);
    };
    return () => { channel.close(); broadcastChannelRef.current = null; };
  }, [projectsLoaded]);

  useEffect(() => {
    if (!projectsLoaded || showStartScreen || !autoSave) return;
    setSaveState("saving");
    const timeout = window.setTimeout(() => {
      const projectsJson = JSON.stringify(projects);
      const receivedRemoteUpdate = remoteProjectsRef.current === projectsJson;
      if (receivedRemoteUpdate) remoteProjectsRef.current = null;
      void saveSandboxProjects(projects).then(() => {
        if (!receivedRemoteUpdate) {
          const projectIds = new Set(projects.map((project) => project.id));
          for (const id of knownProjectsRef.current.keys()) if (!projectIds.has(id)) knownProjectsRef.current.set(id, null);
          for (const project of projects) knownProjectsRef.current.set(project.id, structuredClone(project));
          broadcastChannelRef.current?.postMessage(projects);
        }
        setSaveState("saved");
      }).catch(() => setSaveState("error"));
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [projects, projectsLoaded, showStartScreen, autoSave]);

  useEffect(() => {
    if (!showHistory) return;
    void loadProjectSnapshots(activeProjectId).then(setSnapshots).catch(() => setSaveState("error"));
  }, [showHistory, activeProjectId]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== iframeRef.current?.contentWindow) return;
      if (e.data && e.data.source === "lycium-playground" && e.data.token === sessionToken && e.data.type === "navigation") {
        setPreviewPath(e.data.path || "/");
      } else if (e.data?.source === "lycium-playground" && e.data.token === sessionToken && e.data.type === "resource-status") {
        if (typeof e.data.id === "string" && ["loaded","failed"].includes(e.data.state)) setResourceStates(old => ({ ...old, [e.data.id]: e.data.state }));
      } else if (e.data?.source === "lycium-playground" && e.data.token === sessionToken && e.data.type === "performance") {
        const { metric, name, durationMs, startMs } = e.data;
        if (typeof metric === "string" && typeof name === "string" && Number.isFinite(durationMs) && Number.isFinite(startMs)) {
          setPerformanceEntries(previous => [...previous.slice(-99), { metric: metric.slice(0, 40), name: name.slice(0, 300), durationMs, startMs }]);
        }
      } else if (e.data?.source === "lycium-playground" && e.data.token === sessionToken && e.data.type === "network") {
        setNetworkEntries((previous) => [...previous.slice(-99), { method: String(e.data.method ?? "GET"), url: String(e.data.url ?? ""), status: Number(e.data.status) || undefined, durationMs: Number(e.data.durationMs) || 0, contentType: e.data.contentType ? String(e.data.contentType) : undefined, error: e.data.error ? String(e.data.error) : undefined, time: new Date().toLocaleTimeString([], { hour12: false }) }]);
      } else if (e.data?.source === "lycium-playground" && e.data.token === sessionToken && e.data.type === "inspection") {
        const result = e.data.result as Record<string, unknown>;
        setInspectionResult(result);
        if (e.data.requestId) inspectionRequestsRef.current.get(String(e.data.requestId))?.(result);
        if (!e.data.requestId) setInspectionMode(false);
      } else if (e.data && e.data.source === "lycium-playground" && e.data.token === sessionToken) {
        const time = new Date().toLocaleTimeString([], { hour12: false });
        const sourceMatch = String(e.data.fileName ?? "").match(/lycium-sandbox\/(.+)$/);
        const generatedFileName = sourceMatch ? decodeURIComponent(sourceMatch[1]) : undefined;
        const mapped = e.data.level === "error" && e.data.line && String(e.data.fileName ?? "") === "__lycium_bundle.js"
          ? mapCompiledSourceLocation(previewSourceMapRef.current, Number(e.data.line), Number(e.data.column) || 1)
          : null;
        const fileName = mapped?.fileName ?? generatedFileName;
        const entry: ConsoleEntry = { level: e.data.level === "error" || e.data.level === "warn" || e.data.level === "info" ? e.data.level : "log", text: String(e.data.text ?? "").slice(0, 16000), line: mapped?.line ?? e.data.line, fileName, time };
        if (entry.level === "error") entry.frames = studioStackFrames(entry.text, (line, column) => mapCompiledSourceLocation(previewSourceMapRef.current, line, column));
        if (entry.level === "error") setPreviewError(entry.text);
        executionHistory.current.append(entry);
        refreshExecutions();
        setLogs((prev) => [...prev.slice(-49), entry]);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [sessionToken]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "p") {
        event.preventDefault();
        setQuickOpen(true);
        setQuickOpenQuery("");
        setQuickOpenMode(event.shiftKey ? "commands" : "files");
        setQuickOpenIndex(0);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];
  const files = activeProject.files;
  useEffect(() => { agent.current.observeProject(activeProject); }, [activeProject]);
  const saveNow = useCallback(async () => {
    let next = projects;
    if (formatOnSave) {
      const { formatCode } = await import("./codeStudioFormatting");
      const config = playgroundConfig(activeProject);
      const formatted = await Promise.all(activeProject.files.map(async file => {
        if (file.content.startsWith("data:")) return file;
        let name = file.name;
        if (file.lang === "html" && config.html !== "html") name = config.html === "markdown" ? "index.md" : "index.pug";
        if (file.lang === "css" && config.css !== "css") name = `styles.${config.css === "stylus" ? "styl" : config.css}`;
        if (file.name === "script.js" && config.javascript !== "javascript" && config.javascript !== "coffee") name = `script.${({ typescript: "ts", jsx: "jsx", tsx: "tsx" })[config.javascript]}`;
        try { return { ...file, content: (await formatCode(file.content, name, 0)).formatted }; }
        catch { return file; }
      }));
      next = projects.map(p => p.id === activeProject.id ? { ...p, files: formatted } : p);
      setProjects(next);
    }
    setSaveState("saving");
    try {
      await saveSandboxProjects(next);
      for (const p of next) knownProjectsRef.current.set(p.id, structuredClone(p));
      setSaveState("saved");
    } catch { setSaveState("error"); }
  }, [projects, activeProject, formatOnSave]);
  useEffect(() => {
    const handleSave = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault(); void saveNow();
      }
    };
    window.addEventListener("keydown", handleSave);
    return () => window.removeEventListener("keydown", handleSave);
  }, [saveNow]);
  const activeFile = files.find((f) => f.id === activeFileId) ?? files[0];
  const isFileDirty = (file: SandboxProject["files"][number]) => {
    const savedProject = knownProjectsRef.current.get(activeProject.id);
    const savedFile = savedProject?.files.find((candidate) => candidate.id === file.id);
    return !savedFile || savedFile.name !== file.name || savedFile.content !== file.content;
  };

  useEffect(() => {
    const projectFiles = activeProject.files;
    setProjectDiagnostics(analyzeProjectImports(projectFiles));
    const hasCode = projectFiles.some((file) => /\.[cm]?[jt]sx?$/.test(file.name) && !file.content.startsWith("data:"));
    if (!hasCode) { setTypeDiagnostics([]); setLanguageServiceError(""); return; }
    let cancelled = false;
    const timeout = window.setTimeout(() => {
      void analyzeCodeStudioProject(studioLanguageFiles(activeProject), browserPathForRoute("/code-studio/typescript-libs.json"))
        .then((diagnostics) => { if (!cancelled) { setTypeDiagnostics(diagnostics); setLanguageServiceError(""); } })
        .catch((error: unknown) => { if (!cancelled) setLanguageServiceError(error instanceof Error ? error.message : "Type checking could not start."); });
    }, 500);
    return () => { cancelled = true; window.clearTimeout(timeout); };
  }, [activeProject.files, activeProject.browserTypeFiles]);

  const updateProject = (updater: (p: SandboxProject) => SandboxProject) => {
    setProjects((prev) => prev.map((p) => {
      if (p.id !== activeProject.id) return p;
      const next = updater(p);
      const manifest = (project: SandboxProject) => project.files.find(file => file.name === "package.json")?.content;
      return manifest(p) !== manifest(next) || JSON.stringify(p.packages) !== JSON.stringify(next.packages)
        ? { ...next, browserPackageLock: undefined, browserTypeFiles: undefined } : next;
    }));
  };

  useEffect(() => {
    if (!autoRun || pendingShared) return;
    const t = setTimeout(() => {
      const previous = lastPreviewProject.current;
      const config = playgroundConfig(activeProject);
      const cssOnly = !config.cssProcessing?.prefixes && !config.cssProcessing?.nesting && (!config.cssProcessing?.reset || config.cssProcessing.reset === "none") && previous && previous.id === activeProject.id && !previewStopped && config.css === "css"
        && !activeProject.files.some(file => file.content.startsWith("data:") || (file.lang === "js" && /\bimport\b/.test(file.content)))
        && JSON.stringify({ ...previous, files: previous.files.map(f => f.lang === "css" ? { ...f, content: "" } : f) })
          === JSON.stringify({ ...activeProject, files: activeProject.files.map(f => f.lang === "css" ? { ...f, content: "" } : f) })
        && previous.files.some((f, i) => f.lang === "css" && f.content !== activeProject.files[i]?.content);
      if (cssOnly && iframeRef.current?.contentWindow) {
        const css = activeProject.files.filter(f => f.lang === "css").map(f => f.content).join("\n");
        iframeRef.current.contentWindow.postMessage({ type: "lycium-preview-style", token: sessionToken, css }, "*");
        lastPreviewProject.current = structuredClone(activeProject);
      } else {
        setRunProject(activeProject);
        setPreviewStopped(false);
      }
    }, debounceMs);
    return () => clearTimeout(t);
  }, [activeProject, autoRun, pendingShared, debounceMs, previewStopped, sessionToken]);

  const previewProject = runProject ?? activeProject;
  useEffect(() => {
    let cancelled = false;
    const startedAt = performance.now();
    const id = executionHistory.current.start(previewProject);
    executionId.current = id;
    refreshExecutions();
    const addBuildOutput = (entry: BuildOutputEntry) => setBuildOutput((previous) => [...previous.slice(-199), entry]);
    const timestamp = () => new Date().toLocaleTimeString([], { hour12: false });
    setPreviewError("");
    setBuildState("building");
    addBuildOutput({ level: "info", text: `Building ${previewProject.name} (${previewProject.files.length} files)…`, time: timestamp() });
    void (async () => {
      try {
        const sourceBytes = previewProject.files.reduce((total, file) => total + (file.content.startsWith("data:") ? Math.ceil(file.content.length * 0.75) : new Blob([file.content]).size), 0);
        if (sourceBytes > MAX_PREVIEW_SOURCE_BYTES) throw new Error("This preview exceeds the 2 MiB source limit. Remove or split files before running it.");
        const preparedProject = await preparePlaygroundProject(previewProject);
        const compiledProject = await compileSandboxProject(preparedProject);
        previewSourceMapRef.current = compiledProject.sourceMapBase64;
        const generated = buildSandboxedSrcDoc(compiledProject, sessionToken);
        if (cancelled) { generated.blobUrls.forEach((url) => URL.revokeObjectURL(url)); return; }
        lastPreviewProject.current = structuredClone(previewProject);
        setSrcDoc(generated.srcDoc);
        setBlobUrls(generated.blobUrls);
        setNetworkEntries([]);
        setPerformanceEntries([]);
        setResourceStates({});
        setInspectionResult(null);
        executionHistory.current.transition(id, "ready");
        refreshExecutions();
        setBuildState("complete");
        addBuildOutput({ level: "info", text: `Build completed in ${Math.round(performance.now() - startedAt)} ms.`, time: timestamp() });
      } catch (error) {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : "Could not compile this project for the browser preview.";
        previewSourceMapRef.current = undefined;
        const location = message.match(/(?:^|\n)([^:\n]+\.(?:tsx?|jsx)):(\d+):/);
        addBuildOutput({ level: "error", text: message, time: timestamp(), fileName: location?.[1], line: location ? Number(location[2]) : undefined });
        executionHistory.current.transition(id, "failed", message);
        refreshExecutions();
        setBuildState("failed");
        setPreviewError(message);
        setLogs((previous) => [...previous.slice(-49), {
          level: "error",
          text: message,
          fileName: location?.[1],
          line: location ? Number(location[2]) : undefined,
          time: new Date().toLocaleTimeString([], { hour12: false }),
        }]);
        setPreviewStopped(true);
      }
    })();
    return () => { cancelled = true; };
  }, [previewProject, runKey, sessionToken, refreshExecutions, setPreviewStopped]);

  useEffect(() => {
    if (previewStopped || !srcDoc || srcDoc === "about:blank") return;
    runtimeLimitRef.current = window.setTimeout(() => {
      setPreviewStopped(true, "duration limit");
      setLogs((previous) => [...previous.slice(-49), { level: "warn", text: "Preview stopped after its 30-minute session limit. Run it again to continue.", time: new Date().toLocaleTimeString([], { hour12: false }) }]);
    }, MAX_PREVIEW_SESSION_MS);
    return () => { if (runtimeLimitRef.current !== null) window.clearTimeout(runtimeLimitRef.current); };
  }, [runKey, srcDoc, previewStopped]);

  useEffect(() => {
    return () => {
      blobUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [blobUrls]);

  useEffect(() => () => { readOnlySharePreview?.blobUrls.forEach((url) => URL.revokeObjectURL(url)); }, [readOnlySharePreview]);

  const registerEditor = useCallback((instanceId: string) => {
    editorInstancesRef.current.add(instanceId);
    activeEditorInstanceRef.current ??= instanceId;
  }, []);
  const unregisterEditor = useCallback((instanceId: string) => {
    editorInstancesRef.current.delete(instanceId);
    if (activeEditorInstanceRef.current === instanceId) activeEditorInstanceRef.current = editorInstancesRef.current.values().next().value ?? null;
  }, []);
  const focusEditor = useCallback((instanceId: string) => { activeEditorInstanceRef.current = instanceId; }, []);
  const selectEditorFile = useCallback((instanceId: string, fileId: string) => {
    activeEditorInstanceRef.current = instanceId;
    setActiveFileId(fileId);
  }, []);

  const openFile = (id: string) => {
    setActiveFileId(id);
    const targetInstanceId = activeEditorInstanceRef.current ?? editorInstancesRef.current.values().next().value;
    if (targetInstanceId) setEditorNavigation({ sequence: ++editorNavigationSequenceRef.current, fileId: id, targetInstanceId });
  };

  const triggerRun = () => {
    if (clearOnRun) setLogs([]);
    setRunProject(activeProject);
    setPreviewStopped(false);
    setRunKey((k) => k + 1);
    setPreviewPath("/");
  };
  const createStarterProject = (preset: string) => {
    const project = preset === "blank" ? { ...makeProject("Untitled Project"), files: [{ id: "html", name: "index.html", lang: "html" as const, content: "" }, { id: "css", name: "styles.css", lang: "css" as const, content: "" }, { id: "js", name: "script.js", lang: "js" as const, content: "" }] } : makeProject("Untitled Project", preset);
    setProjects((current) => current.length === 1 && current[0].name === "My Sandbox" ? [project] : [...current, project]);
    setActiveProjectId(project.id);
    setActiveFileId(project.files[0]?.id ?? "");
    setRunProject(project);
    setPreviewStopped(false);
    setShowStartScreen(false);
  };
  const openProjectCopy = (source: SandboxProject) => {
    const copy = { ...structuredClone(source), id: crypto.randomUUID() };
    setProjects(current => [...current, copy]);
    setActiveProjectId(copy.id);
    setActiveFileId(copy.files[0]?.id ?? "html");
    setRunProject(copy); setPreviewStopped(false); setShowStartScreen(false);
  };
  const saveAsTemplate = () => {
    const name = window.prompt("Template name:", activeProject.name);
    if (!name?.trim()) return;
    const next = [...userTemplates, { ...structuredClone(activeProject), name: name.trim() }];
    try { localStorage.setItem("lycium.code-studio.templates.v1", JSON.stringify(next)); setUserTemplates(next); }
    catch { setLectureDemoStatus("Template storage is full. Export the project instead."); }
  };
  const loadProjectTemplate = (presetKey: string) => {
    const template = PRESETS[presetKey];
    if (!template) return;
    const nextProject = { ...makeProject(activeProject.name, presetKey), id: activeProject.id };
    updateProject(() => nextProject);
    setActiveFileId(nextProject.files[0]?.id ?? "");
    setRunProject(nextProject);
    setPreviewStopped(false);
    setRunKey((key) => key + 1);
    setShowProjectMenu(false);
  };
  const navigatePreview = (path: string) => {
    const target = path.trim() || "/";
    setPreviewPath(target.startsWith("/") || target.startsWith("#") ? target : `/${target}`);
    iframeRef.current?.contentWindow?.postMessage({ type: "lycium-preview-navigate", token: sessionToken, path: target.startsWith("/") || target.startsWith("#") ? target : `/${target}` }, "*");
  };
  const requestFormat = () => {
    if (!activeFile || activeFile.content.startsWith("data:")) return;
    setFormatStatus("Formatting…");
    setFormatRequestFileId(activeFile.id);
    setFormatRequest((request) => request + 1);
  };
  const openStandalonePreview = () => {
    const previewWindow = window.open("about:blank", "_blank");
    if (!previewWindow) return;
    previewWindow.document.title = `${activeProject.name} · Preview`;
    previewWindow.document.body.style.cssText = "margin:0;width:100vw;height:100vh;overflow:hidden;background:#fff";
    const frame = previewWindow.document.createElement("iframe");
    frame.title = `${activeProject.name} preview`;
    frame.setAttribute("sandbox", "allow-scripts");
    frame.style.cssText = "border:0;width:100%;height:100%";
    previewWindow.document.body.append(frame);
    let standaloneBlobUrls: string[] = [];
    void compileSandboxProject(activeProject).then((project) => {
      const standalone = buildSandboxedSrcDoc(project, crypto.randomUUID());
      standaloneBlobUrls = standalone.blobUrls;
      if (!previewWindow.closed) frame.srcdoc = standalone.srcDoc;
    }).catch((error: unknown) => {
      if (!previewWindow.closed) previewWindow.document.body.textContent = error instanceof Error ? error.message : "Could not compile this preview.";
    });
    const cleanup = window.setInterval(() => {
      if (!previewWindow.closed) return;
      standaloneBlobUrls.forEach((url) => URL.revokeObjectURL(url));
      window.clearInterval(cleanup);
    }, 1000);
  };
  const previewSharedProject = async () => {
    if (!pendingShared) return;
    try {
      const compiledProject = await compileSandboxProject(pendingShared);
      const preview = buildSandboxedSrcDoc(compiledProject, crypto.randomUUID());
      setReadOnlySharePreview({ ...preview, name: pendingShared.name });
    } catch (error) {
      setLogs((previous) => [...previous.slice(-49), { level: "error", text: error instanceof Error ? error.message : "Could not compile this shared project.", time: new Date().toLocaleTimeString([], { hour12: false }) }]);
    }
  };
  const undoLastDelete = () => {
    if (!undoProject) return;
    setProjects((current) => current.map((project) => project.id === undoProject.id ? undoProject : project));
    setActiveProjectId(undoProject.id);
    setActiveFileId(undoProject.files[0]?.id ?? "");
    setUndoProject(null);
  };
  const resolveTabConflict = (useIncoming: boolean) => {
    if (!tabConflict) return;
    const chosen = useIncoming ? tabConflict.incoming : tabConflict.current;
    const id = tabConflict.current.id;
    const merged = chosen
      ? projectsRef.current.some((project) => project.id === id) ? projectsRef.current.map((project) => project.id === id ? chosen : project) : [...projectsRef.current, chosen]
      : projectsRef.current.filter((project) => project.id !== id);
    knownProjectsRef.current.set(id, chosen ? structuredClone(chosen) : null);
    const mergedJson = JSON.stringify(merged);
    if (useIncoming) remoteProjectsRef.current = mergedJson;
    setProjects(merged);
    if (chosen) setActiveProjectId(chosen.id);
    else if (!merged.some((project) => project.id === activeProjectId) && merged[0]) setActiveProjectId(merged[0].id);
    setTabConflict(null);
    if (!useIncoming) broadcastChannelRef.current?.postMessage(merged);
  };

  const saveSnapshot = async () => {
    await saveProjectSnapshot(activeProject);
    setSnapshots(await loadProjectSnapshots(activeProject.id));
  };

  const restoreSnapshot = (snapshot: SandboxSnapshot) => {
    if (!window.confirm(`Restore "${snapshot.projectName}" from ${new Date(snapshot.createdAt).toLocaleString()}? Current changes will be saved as a snapshot.`)) return;
    void saveProjectSnapshot(activeProject).then(() => {
      const restored = { ...snapshot.project, id: activeProject.id };
      setProjects((current) => current.map((project) => project.id === activeProject.id ? restored : project));
      setActiveFileId(restored.files[0]?.id ?? "");
      setRunProject(restored);
      setPreviewStopped(false);
      setRunKey((key) => key + 1);
      setShowHistory(false);
    }).catch(() => setSaveState("error"));
  };

  const commitNewFile = () => {
    const trimmed = newFileName.trim();
    if (!trimmed) return;
    try {
      const name = projectPath(trimmed.includes(".") ? trimmed : trimmed + ".js").slice(1);
      if (activeProject.files.some(file => file.name === name)) throw new Error("File already exists.");
      const parent = name.split("/").slice(0, -1).join("/");
      const prepared = parent ? createProjectDirectory(activeProject, parent, true) : activeProject;
      const next = writeProjectText(prepared, name, "");
      updateProject(() => next);
      setActiveFileId(next.files.find(file => file.name === name)!.id);
      setCreatingFile(false);
      setNewFileName("");
    } catch (error) { window.alert(error instanceof Error ? error.message : "Invalid file path."); }
  };

  const commitNewFolder = () => {
    if (!newFolderName.trim()) return;
    try {
      const next = createProjectDirectory(activeProject, newFolderName.trim(), true);
      updateProject(() => next);
      setCreatingFolder(false);
      setNewFolderName("");
    } catch (error) { window.alert(error instanceof Error ? error.message : "Invalid folder path."); }
  };

  const removeFile = (id: string) => {
    if (files.length <= 1) return;
    const target = files.find((f) => f.id === id);
    if (target && !window.confirm(`Delete "${target.name}"?`)) return;
    const next = files.filter((f) => f.id !== id);
    setUndoProject(structuredClone(activeProject));
    updateProject((proj) => ({ ...proj, files: next }));
    if (activeFileId === id) setActiveFileId(next[0].id);
  };

  const removeFolder = (folder: string) => {
    if (!window.confirm(`Delete folder "${folder}" and all its contents?`)) return;
    const removedFiles = files.filter((file) => file.name.startsWith(`${folder}/`));
    const remaining = files.filter((file) => !file.name.startsWith(`${folder}/`));
    const nextFiles = remaining.length ? remaining : [{ id: crypto.randomUUID(), name: "index.html", lang: "html" as const, content: "" }];
    setUndoProject(structuredClone(activeProject));
    updateProject((project) => ({
      ...project,
      entryFile: removedFiles.some((file) => file.name === project.entryFile) ? nextFiles.find((file) => file.lang === "js")?.name : project.entryFile,
      files: nextFiles,
      folders: (project.folders ?? []).filter((path) => path !== folder && !path.startsWith(`${folder}/`)),
    }));
    const removedIds = new Set(removedFiles.map((file) => file.id));
    if (removedIds.has(activeFileId)) {
      setActiveFileId(nextFiles.find((file) => file.lang === "html")?.id ?? nextFiles[0].id);
    }
  };

  const duplicateFolder = (folder: string) => {
    const parent = folder.includes("/") ? folder.slice(0, folder.lastIndexOf("/")) + "/" : "";
    const leaf = folder.split("/").at(-1) ?? folder;
    const existing = new Set([...files.map(file => file.name), ...(activeProject.folders ?? [])]);
    let destination = parent + leaf + " copy", suffix = 2;
    while (existing.has(destination)) destination = parent + leaf + " copy " + suffix++;
    transferInExplorer(folder, destination, "copy");
  };

  const transferInExplorer = (source: string, destination: string, mode: "copy" | "move") => {
    try {
      const next = transferProjectPath(activeProject, source, destination, mode);
      if (next === activeProject) return;
      setUndoProject(structuredClone(activeProject));
      updateProject(() => next);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Could not move project path.");
    }
  };
  const togglePathSelection = (path: string) => setSelectedPaths(previous =>
    previous.includes(path) ? previous.filter(item => item !== path) : [...previous, path]);
  const applySelection = (operation: "copy" | "move" | "delete") => {
    if (!selectedPaths.length) return;
    const destination = operation === "delete" ? "/" : window.prompt("Destination directory (project-relative)", "/");
    if (destination === null || (operation === "delete" && !window.confirm("Delete the selected paths and their contents?"))) return;
    try {
      const next = editProjectSelection(activeProject, selectedPaths, operation, destination);
      setUndoProject(structuredClone(activeProject));
      updateProject(() => next);
      if (!next.files.some(file => file.id === activeFileId)) setActiveFileId(next.files[0].id);
      setSelectedPaths([]); setSelectionMode(false);
    } catch (error) { window.alert(error instanceof Error ? error.message : "Selection could not be changed."); }
  };

  const moveFileToFolder = (fileId: string, folder: string) => {
    const file = files.find(candidate => candidate.id === fileId);
    if (file) transferInExplorer(file.name, projectPath(file.name.split("/").at(-1) ?? file.name, "/" + folder), "move");
  };

  const moveFolderToFolder = (source: string, destinationParent: string) => {
    transferInExplorer(source, projectPath(source.split("/").at(-1) ?? source, "/" + destinationParent), "move");
  };

  const commitNewPkg = () => {
    const pkg = newPkgName.trim();
    if (pkg && !activeProject.packages.includes(pkg)) {
      updateProject((proj) => ({ ...proj, packages: [...proj.packages, pkg] }));
    }
    setAddingPkg(false);
    setNewPkgName("");
  };

  const errorCount = logs.filter((l) => l.level === "error").length;
  const comparisonSnapshot = snapshots.find((snapshot) => snapshot.id === compareSnapshotId);
  const snapshotDiff = comparisonSnapshot ? (() => {
    const before = new Map(comparisonSnapshot.project.files.map((file) => [file.name, file.content]));
    const now = new Map(activeProject.files.map((file) => [file.name, file.content]));
    return [
      ...[...now].flatMap(([name, content]) => !before.has(name) ? [{ name, kind: "Added" }] : before.get(name) !== content ? [{ name, kind: "Changed" }] : []),
      ...[...before.keys()].filter((name) => !now.has(name)).map((name) => ({ name, kind: "Removed" })),
    ];
  })() : [];
  const searchResults = searchQuery.trim() ? files.filter((file) => !file.content.startsWith("data:")).flatMap((file) => {
    const escapedQuery = searchRegex ? searchQuery.trim() : searchQuery.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    let matcher: RegExp;
    try { matcher = new RegExp(escapedQuery, searchCaseSensitive ? "g" : "gi"); } catch { return []; }
    let offset = 0;
    return file.content.split("\n").flatMap((line, index) => {
      const lineOffset = offset;
      offset += line.length + 1;
      matcher.lastIndex = 0;
      return Array.from(line.matchAll(matcher), (match) => ({ file, line: index + 1, snippet: line.trim() || "(blank line)", from: lineOffset + (match.index ?? 0), to: lineOffset + (match.index ?? 0) + match[0].length }));
    });
  }) : [];

  const openSearchResult = (result: (typeof searchResults)[number]) => {
    openFile(result.file.id);
    setSearchSelection({ from: result.from, to: result.to, id: Date.now() });
  };

  const openConsoleLocation = (entry: ConsoleEntry) => {
    if (!entry.fileName || !entry.line) return;
    const file = files.find((candidate) => candidate.name === entry.fileName);
    if (!file) return;
    const lines = file.content.split("\n");
    const from = lines.slice(0, Math.max(0, entry.line - 1)).reduce((offset, line) => offset + line.length + 1, 0);
    openFile(file.id);
    setSearchSelection({ from, to: from + (lines[entry.line - 1]?.length ?? 0), id: Date.now() });
  };
  const openSyntaxLocation = (diagnostic: (typeof syntaxDiagnostics)[number]) => {
    const file = files.find((candidate) => candidate.id === diagnostic.fileId);
    if (!file) return;
    const lines = file.content.split("\n");
    const from = lines.slice(0, Math.max(0, diagnostic.line - 1)).reduce((offset, line) => offset + line.length + 1, 0);
    openFile(file.id);
    setSearchSelection({ from, to: from + (lines[diagnostic.line - 1]?.length ?? 0), id: Date.now() });
  };
  const queryLanguage = (fileName: string, position: number, kind: StudioLanguageQuery, completionIndex?: number) =>
    queryCodeStudioLanguage(studioLanguageFiles(activeProject), fileName, position, kind, browserPathForRoute("/code-studio/typescript-libs.json"), completionIndex);
  const languageAction = async (fileName: string, position: number, kind: "references" | "rename" | "symbols") => {
    try {
      const result = await queryLanguage(fileName, position, kind);
      const locations = result.locations ?? [];
      if (kind !== "rename") { setLanguageLocations(locations); return; }
      if (!locations.length) return;
      const name = window.prompt("New symbol name");
      if (!name || !/^[A-Za-z_$][\w$]*$/.test(name)) return;
      const changes = activeProject.files.flatMap(file => {
        const edits = locations.filter(item => item.fileId === file.id).sort((a,b) => b.start - a.start);
        if (!edits.length) return [];
        let after = file.content;
        for (const edit of edits) after = after.slice(0, edit.start) + (edit.prefix ?? "") + name + (edit.suffix ?? "") + after.slice(edit.start + edit.length);
        return [{ path: file.name, before: file.content, after }];
      });
      setReviewIndex(0); setPendingReview({ projectId: activeProject.id, changes });
      window.dispatchEvent(new CustomEvent("lycium-workbench-open-panel", { detail: "diff-review" }));
    } catch (error) { setLanguageServiceError(error instanceof Error ? error.message : "Language query failed."); }
  };

  const openTypeScriptSymbol = (fileName: string, offset: number) => {
    void findCodeStudioDefinition(studioLanguageFiles(activeProject), fileName, offset, browserPathForRoute("/code-studio/typescript-libs.json"))
      .then((definition) => {
        if (!definition) return;
        const target = activeProject.files.find((file) => file.id === definition.fileId);
        if (!target) return;
        const from = target.content.split("\n").slice(0, definition.line - 1).reduce((sum, line) => sum + line.length + 1, 0) + definition.column - 1;
        openFile(target.id);
        setSearchSelection({ from, to: Math.min(target.content.length, from + 1), id: Date.now() });
      })
      .catch((error: unknown) => setLanguageServiceError(error instanceof Error ? error.message : "Symbol navigation could not start."));
  };

  const replaceAllSearchResults = () => {
    if (!searchQuery.trim() || !searchResults.length) return;
    const pattern = searchRegex ? searchQuery.trim() : searchQuery.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    let matcher: RegExp;
    try { matcher = new RegExp(pattern, searchCaseSensitive ? "g" : "gi"); } catch { return; }
    updateProject((project) => ({ ...project, files: project.files.map((file) => file.content.startsWith("data:") ? file : { ...file, content: file.content.replace(matcher, replaceQuery) }) }));
  };

  const organizeActiveImports = () => {
    void queryLanguage(activeFile.name, 0, "organizeImports").then(result => {
      const edits = result.fixes?.[0]?.changes ?? [];
      if (!edits.length) { setFormatStatus("Imports are already organized."); return; }
      updateProject(project => ({ ...project, files: project.files.map(file => {
        if (file.name !== activeFile.name || file.content !== activeFile.content) return file;
        let content = file.content;
        for (const edit of edits.filter(item => item.fileName === file.name).sort((a, b) => b.start - a.start)) {
          content = content.slice(0, edit.start) + edit.text + content.slice(edit.start + edit.length);
        }
        return { ...file, content };
      }) }));
      setFormatStatus("Organized imports.");
    }).catch((error: unknown) => setFormatStatus(error instanceof Error ? error.message : "Organize imports failed."));
  };

  const quickOpenItems = quickOpenMode === "files"
    ? files.filter((file) => file.name.toLowerCase().includes(quickOpenQuery.trim().toLowerCase())).slice(0, 30).map((file) => ({ id: file.id, label: file.name, detail: "File", run: () => openFile(file.id) }))
    : [
      { id: "symbols", label: "Workspace Symbols", detail: "Browse project-wide TypeScript symbols", run: () => { void languageAction(activeFile.name, 0, "symbols"); } },
      { id: "organize-imports", label: "Organize Imports", detail: "Remove unused imports and sort the active file (Ctrl/Cmd+Alt+O)", run: organizeActiveImports },
      { id: "run", label: "Run Preview", detail: "Execute the current project", run: triggerRun },
      { id: "format", label: "Format File", detail: "Format the current file (Ctrl/Cmd+Shift+F)", run: requestFormat },
      { id: "stop", label: "Stop Preview", detail: "Stop the current preview", run: () => setPreviewStopped(true) },
      { id: "explorer", label: "Open Explorer", detail: "Browse project files", run: () => openWorkbenchPanel("explorer") },
      { id: "autorun", label: `${autoRun ? "Disable" : "Enable"} Auto-run`, detail: "Control preview updates after edits", run: () => setAutoRun((enabled) => !enabled) },
      { id: "settings", label: "Open Project Settings", detail: "Configure editor and preview", run: () => openWorkbenchPanel("settings") },
      { id: "search", label: "Search Project Files", detail: "Find or replace across the project", run: () => openWorkbenchPanel("search") },
      { id: "new-file", label: "Create File", detail: "Add a file to the project", run: () => { openWorkbenchPanel("explorer"); setCreatingFile(true); setNewFileName(""); } },
      { id: "new-folder", label: "Create Folder", detail: "Add a nested folder", run: () => { openWorkbenchPanel("explorer"); setCreatingFolder(true); setNewFolderName(""); } },
      { id: "snapshot", label: "Save Snapshot", detail: "Create a restorable project version", run: () => { void saveSnapshot().catch(() => setSaveState("error")); } },
      { id: "download", label: "Download Project ZIP", detail: "Export project files and folders", run: () => downloadArchive(activeProject.name, files, activeProject.folders ?? []) },
    ].filter((command) => `${command.label} ${command.detail}`.toLowerCase().includes(quickOpenQuery.trim().toLowerCase()));

  const uploadFiles = async (uploaded: FileList | null) => {
    if (!uploaded?.length) return;
    const selectedFiles = Array.from(uploaded);
    const firstPath = selectedFiles[0].webkitRelativePath;
    const folderRoot = firstPath ? firstPath.split("/")[0] : "";
    const imported = await Promise.all(Array.from(uploaded).map(async (file) => {
      const relativePath = (file.webkitRelativePath || file.name).replace(/^\/+/, "");
      const name = folderRoot && relativePath.startsWith(`${folderRoot}/`) ? relativePath.slice(folderRoot.length + 1) : relativePath;
      const isText = file.type.startsWith("text/") || /\.(html?|css|[cm]?js|tsx?|jsx?|json|md|txt|csv|svg|xml|ya?ml|toml)$/i.test(name);
      const content = isText ? await file.text() : await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      return { id: `${Date.now()}-${crypto.randomUUID()}`, name, lang: inferLang(name), content };
    }));
    const importedFolders = imported.flatMap((file) => {
      const segments = file.name.split("/");
      return segments.slice(0, -1).map((_, index) => segments.slice(0, index + 1).join("/"));
    });
    const conflicts = imported.filter((incoming) => files.some((existing) => existing.name === incoming.name));
    const choice = conflicts.length ? window.prompt(`${conflicts.length} path(s) already exist. Type replace, skip, or keep-both.`, "keep-both")?.trim().toLowerCase() : "replace";
    if (!choice || !["replace", "skip", "keep-both"].includes(choice)) return;
    const existingNames = new Set(files.map((file) => file.name));
    const resolvedImports = imported.flatMap((incoming) => {
      const conflict = existingNames.has(incoming.name);
      if (conflict && choice === "skip") return [];
      if (conflict && choice === "keep-both") {
        const dot = incoming.name.lastIndexOf(".");
        const stem = dot > incoming.name.lastIndexOf("/") ? incoming.name.slice(0, dot) : incoming.name;
        const extension = stem === incoming.name ? "" : incoming.name.slice(dot);
        let suffix = 2;
        let name = `${stem} (${suffix})${extension}`;
        while (existingNames.has(name)) name = `${stem} (${++suffix})${extension}`;
        existingNames.add(name);
        return [{ ...incoming, id: crypto.randomUUID(), name }];
      }
      existingNames.add(incoming.name);
      return [incoming];
    });
    setUndoProject(structuredClone(activeProject));
    updateProject((project) => {
      const byName = new Map(project.files.map((file) => [file.name, file]));
      for (const file of resolvedImports) byName.set(file.name, { ...byName.get(file.name), ...file, id: byName.get(file.name)?.id ?? file.id });
      return { ...project, files: [...byName.values()], folders: [...new Set([...(project.folders ?? []), ...importedFolders])] };
    });
    const first = resolvedImports[0];
    if (first) {
      const firstId = files.find((file) => file.name === first.name)?.id ?? first.id;
      setActiveFileId(firstId);
    }
  };

  const importArchive = async (archive: File | undefined) => {
    if (!archive) return;
    const entries = await readCodeArchive(archive);
    const imported: SandboxProject["files"] = [];
    const importedFolders = new Set<string>();
    for (const [entryName, bytes] of Object.entries(entries)) {
      const name = entryName.replace(/\\/g, "/").replace(/^\/+/, "");
      const segments = name.split("/").filter((segment) => segment && segment !== "." && segment !== "..");
      if (!segments.length) continue;
      const safeName = segments.join("/");
      if (name.endsWith("/")) {
        for (let index = 1; index <= segments.length; index += 1) importedFolders.add(segments.slice(0, index).join("/"));
        continue;
      }
      for (let index = 1; index < segments.length; index += 1) importedFolders.add(segments.slice(0, index).join("/"));
      const textFile = /\.(html?|css|[cm]?js|tsx?|jsx?|json|md|txt|csv|svg|xml|ya?ml|toml)$/i.test(safeName);
      const base64 = textFile ? "" : Array.from({ length: Math.ceil(bytes.length / 0x8000) }, (_, index) => String.fromCharCode(...bytes.subarray(index * 0x8000, (index + 1) * 0x8000))).join("");
      const content = textFile ? strFromU8(bytes) : `data:${mimeTypeForFile(safeName)};base64,${btoa(base64)}`;
      imported.push({ id: `${Date.now()}-${crypto.randomUUID()}`, name: safeName, lang: inferLang(safeName), content });
    }
    if (!imported.length && !importedFolders.size) return;
    const conflicts = imported.filter((incoming) => files.some((existing) => existing.name === incoming.name));
    const choice = conflicts.length ? window.prompt(`${conflicts.length} path(s) already exist. Type replace, skip, or keep-both.`, "keep-both")?.trim().toLowerCase() : "keep-both";
    if (!choice || !["replace", "skip", "keep-both"].includes(choice)) return;
    const existingNames = new Set(files.map((file) => file.name));
    const merged = imported.flatMap((incoming) => {
      const conflict = existingNames.has(incoming.name);
      if (conflict && choice === "skip") return [];
      if (conflict && choice === "keep-both") {
        const dot = incoming.name.lastIndexOf(".");
        const stem = dot > incoming.name.lastIndexOf("/") ? incoming.name.slice(0, dot) : incoming.name;
        const extension = stem === incoming.name ? "" : incoming.name.slice(dot);
        let suffix = 2;
        let name = `${stem} (${suffix})${extension}`;
        while (existingNames.has(name)) name = `${stem} (${++suffix})${extension}`;
        existingNames.add(name);
        return [{ ...incoming, id: crypto.randomUUID(), name }];
      }
      existingNames.add(incoming.name);
      return [incoming];
    });
    setUndoProject(structuredClone(activeProject));
    updateProject((project) => {
      const byName = new Map(project.files.map((file) => [file.name, file]));
      for (const file of merged) byName.set(file.name, { ...byName.get(file.name), ...file, id: byName.get(file.name)?.id ?? file.id });
      return { ...project, files: [...byName.values()], folders: [...new Set([...(project.folders ?? []), ...importedFolders])] };
    });
    if (merged[0]) {
      const targetId = files.find((file) => file.name === merged[0].name)?.id ?? merged[0].id;
      setActiveFileId(targetId);
    }
  };

  const folderChildren = (folder: string) => (activeProject.folders ?? []).filter((candidate) => {
    const parent = candidate.includes("/") ? candidate.slice(0, candidate.lastIndexOf("/")) : "";
    return parent === folder;
  });
  const directFolderFiles = (folder: string) => files.filter((file) => {
    const parent = file.name.includes("/") ? file.name.slice(0, file.name.lastIndexOf("/")) : "";
    return parent === folder;
  });
  const renameFile = (file: SandboxProject["files"][number]) => {
    const currentName = file.name.split("/").at(-1) ?? file.name;
    const nextName = window.prompt("Rename file", currentName)?.trim();
    if (!nextName || nextName === currentName || nextName.includes("/")) return;
    const path = file.name.includes("/") ? `${file.name.slice(0, file.name.lastIndexOf("/"))}/${nextName}` : nextName;
    if (files.some((candidate) => candidate.id !== file.id && candidate.name === path)) {
      window.alert(`A file named "${path}" already exists.`);
      return;
    }
    transferInExplorer(file.name, path, "move");
  };
  const duplicateFile = (file: SandboxProject["files"][number]) => {
    const slash = file.name.lastIndexOf("/");
    const directory = slash >= 0 ? file.name.slice(0, slash + 1) : "";
    const leaf = slash >= 0 ? file.name.slice(slash + 1) : file.name;
    const dot = leaf.lastIndexOf(".");
    const stem = dot > 0 ? leaf.slice(0, dot) : leaf;
    const extension = dot > 0 ? leaf.slice(dot) : "";
    let suffix = 2;
    let name = `${directory}${stem} copy${extension}`;
    while (files.some((candidate) => candidate.name === name)) name = `${directory}${stem} copy ${suffix++}${extension}`;
    const copy = { ...file, id: crypto.randomUUID(), name };
    setUndoProject(structuredClone(activeProject));
    updateProject((project) => ({ ...project, files: [...project.files, copy] }));
    openFile(copy.id);
  };
  const renderFileActions = (file: SandboxProject["files"][number]) => {
    const isOpen = openFileActionsId === file.id;
    return <div className="cp-file-overflow" ref={isOpen ? fileActionsRef : null}>
      <button type="button" className="cp-file-actions-trigger" aria-label={`File actions for ${file.name}`} aria-expanded={isOpen} aria-controls={`cp-file-actions-${file.id}`} title="File actions" onClick={() => setOpenFileActionsId(current => current === file.id ? null : file.id)}>
        <MoreVertical size={14} />
      </button>
      {isOpen && <div id={`cp-file-actions-${file.id}`} className="cp-file-overflow-panel" role="group" aria-label={`Actions for ${file.name}`}>
        <button type="button" onClick={() => { setOpenFileActionsId(null); duplicateFile(file); }}><Copy size={13} />Duplicate</button>
        <button type="button" onClick={() => { setOpenFileActionsId(null); downloadFile(file); }}><Download size={13} />Download</button>
        <button type="button" disabled={files.length <= 1} title={files.length <= 1 ? "A project must keep at least one file." : `Delete ${file.name}`} onClick={() => { setOpenFileActionsId(null); removeFile(file.id); }}><Trash2 size={13} />Delete</button>
      </div>}
    </div>;
  };
  const renderFolderActions = (folder: string) => {
    const key = `folder:${folder}`;
    const isOpen = openFileActionsId === key;
    const safeId = folder.replace(/[^a-z0-9_-]/gi, "-");
    return <div className="cp-file-overflow" ref={isOpen ? fileActionsRef : null}>
      <button type="button" className="cp-file-actions-trigger" aria-label={`Folder actions for ${folder}`} aria-expanded={isOpen} aria-controls={`cp-folder-actions-${safeId}`} title="Folder actions" onClick={() => setOpenFileActionsId((current) => current === key ? null : key)}><MoreVertical size={14} /></button>
      {isOpen && <div id={`cp-folder-actions-${safeId}`} className="cp-file-overflow-panel" role="group" aria-label={`Actions for ${folder}`}>
        <button type="button" onClick={() => { setOpenFileActionsId(null); renameFolder(folder); }}><Pencil size={13} />Rename</button>
        <button type="button" onClick={() => { setOpenFileActionsId(null); duplicateFolder(folder); }}><Copy size={13} />Duplicate</button>
        <button type="button" onClick={() => { setOpenFileActionsId(null); const folderFiles = files.filter((file) => file.name.startsWith(`${folder}/`)).map((file) => ({ ...file, name: file.name.slice(folder.length + 1) })); const folderPaths = (activeProject.folders ?? []).filter((path) => path.startsWith(`${folder}/`)).map((path) => path.slice(folder.length + 1)); downloadArchive(folder, folderFiles, folderPaths); }}><Download size={13} />Download folder</button>
        <button type="button" onClick={() => { setOpenFileActionsId(null); removeFolder(folder); }}><Trash2 size={13} />Delete</button>
      </div>}
    </div>;
  };
  const renameFolder = (folder: string) => {
    const leaf = folder.split("/").at(-1) ?? folder;
    const nextLeaf = window.prompt("Rename folder", leaf)?.trim();
    if (!nextLeaf || nextLeaf === leaf || nextLeaf.includes("/")) return;
    const parent = folder.includes("/") ? folder.slice(0, folder.lastIndexOf("/")) : "";
    const nextPath = parent ? `${parent}/${nextLeaf}` : nextLeaf;
    if ((activeProject.folders ?? []).some((candidate) => candidate === nextPath || candidate.startsWith(`${nextPath}/`)) || files.some((file) => file.name === nextPath)) {
      window.alert(`A file or folder named "${nextPath}" already exists.`);
      return;
    }
    transferInExplorer(folder, nextPath, "move");
  };
  const renderFolder = (folder: string, depth = 0): React.ReactNode => {
    const isCollapsed = Boolean(collapsedFolders[folder]);
    return <div key={folder} className="cp-folder-node" role="treeitem" aria-expanded={!isCollapsed}>
      <div className={`cp-folder-row${dragOverFolder === folder ? " is-drop-target" : ""}`} style={{ paddingLeft: `${depth * 12}px` }}>
        {selectionMode && <input type="checkbox" aria-label={`Select folder ${folder}`} checked={selectedPaths.includes(folder)} onChange={() => togglePathSelection(folder)} />}
        <button type="button" draggable onDragStart={(event) => { event.dataTransfer.setData("application/x-lycium-folder", folder); event.dataTransfer.effectAllowed = "move"; }} onDragOver={(event) => { event.preventDefault(); event.stopPropagation(); setDragOverFolder(folder); }} onDragLeave={() => setDragOverFolder(null)} onDrop={(event) => { event.preventDefault(); event.stopPropagation(); setDragOverFolder(null); const fileId = event.dataTransfer.getData("application/x-lycium-file"); const sourceFolder = event.dataTransfer.getData("application/x-lycium-folder"); if (fileId) moveFileToFolder(fileId, folder); else if (sourceFolder) moveFolderToFolder(sourceFolder, folder); }} onDoubleClick={() => renameFolder(folder)} onClick={() => setCollapsedFolders((current) => ({ ...current, [folder]: !current[folder] }))} className="cp-file-btn cp-folder-button" aria-expanded={!isCollapsed} title="Drag to move, double-click to rename">
          <span className="cp-folder-chevron">{isCollapsed ? "▸" : "▾"}</span><Folder aria-hidden="true" size={14} /><span>{folder.split("/").at(-1)}</span>
        </button>
        {renderFolderActions(folder)}
      </div>
      {!isCollapsed && <div role="group">
        {folderChildren(folder).map((child) => renderFolder(child, depth + 1))}
        {directFolderFiles(folder).map((file) => <div key={file.id} role="treeitem" aria-selected={activeFile.id === file.id} className="cp-file-row cp-file-row-nested" style={{ paddingLeft: `${(depth + 1) * 12}px` }}>
          {selectionMode && <input type="checkbox" aria-label={`Select file ${file.name}`} checked={selectedPaths.includes(file.name)} onChange={() => togglePathSelection(file.name)} />}
          <button type="button" draggable onDragStart={(event) => { event.dataTransfer.setData("application/x-lycium-file", file.id); event.dataTransfer.effectAllowed = "move"; }} onClick={() => openFile(file.id)} onDoubleClick={() => renameFile(file)} className={`cp-file-btn ${activeFile.id === file.id ? "is-active" : ""}`} title="Drag to move, double-click to rename">
            <FileIcon name={file.name} /><span>{file.name.split("/").at(-1)}{isFileDirty(file) ? " •" : ""}</span>
          </button>
          {renderFileActions(file)}
        </div>)}
      </div>}
    </div>;
  };

  const renderEditor = (file: SandboxProject["files"][number], editorInstanceId: string, isActive: boolean) => file.content.startsWith("data:") ? (() => {
    const mime = file.content.match(/^data:([^;,]+)/)?.[1] ?? mimeTypeForFile(file.name);
    return <div className="cp-asset-preview">
      {mime.startsWith("image/") ? <img src={file.content} alt={file.name} /> : mime.startsWith("audio/") ? <audio controls src={file.content} /> : mime.startsWith("video/") ? <video controls src={file.content} /> : mime === "application/pdf" ? <iframe title={`Preview ${file.name}`} src={file.content} /> : <div><FileIcon name={file.name} /><p>Preview is unavailable for this file type.</p></div>}
      <button type="button" className="cp-btn" onClick={() => downloadFile(file)}><Download size={13} />Download {file.name.split("/").at(-1)}</button>
    </div>;
  })() : <CodeStudioEditor
    fileId={editorInstanceId}
    name={file.name}
    syntaxName={(() => {
      if (!playgroundMode) return undefined;
      const config = playgroundConfig(activeProject);
      if (file.id === files.find(f => f.lang === "html")?.id && config.html !== "html") return config.html === "markdown" ? "index.md" : "index.pug";
      if (file.id === files.find(f => f.lang === "css")?.id && config.css !== "css") return `styles.${config.css === "stylus" ? "styl" : config.css}`;
      if (file.name === "script.js" && config.javascript !== "javascript" && config.javascript !== "coffee") return `script.${({ typescript: "ts", jsx: "jsx", tsx: "tsx" })[config.javascript]}`;
      return undefined;
    })()}
    value={file.content}
    fontSize={fontSize}
    wordWrap={wordWrap}
    indentSize={indentSize}
    editorTheme={editorTheme}
    selection={isActive && searchSelection && file.id === activeFileId ? searchSelection : undefined}
    formatRequest={isActive && file.id === formatRequestFileId ? formatRequest : 0}
    onChange={(value) => updateProject((project) => ({ ...project, files: project.files.map((item) => item.id === file.id ? { ...item, content: value } : item) }))}
    onCursor={isActive ? (ln, col) => setCursor({ ln, col }) : () => undefined}
    onRun={triggerRun}
    onFormatRequest={isActive ? requestFormat : () => undefined}
    onFormatStatus={isActive ? (message) => { setFormatStatus(message); if (!message.startsWith("Formatting")) setFormatRequestFileId(null); } : () => undefined}
    onDiagnostics={isActive ? (items) => setSyntaxDiagnostics(items.map((item) => ({ ...item, fileId: file.id, fileName: file.name }))) : () => undefined}
    onOpenFile={(path) => { const target = files.find((candidate) => candidate.name === path); if (!target) return false; openFile(target.id); return true; }}
    onOpenSymbol={(position) => openTypeScriptSymbol(file.name, position)}
    onLanguageQuery={(kind, position, index) => queryLanguage(file.name, position, kind, index)}
    onLanguageAction={(kind, position) => {
      if (kind !== "fixes" && kind !== "organizeImports") { void languageAction(file.name, position, kind); return; }
      void queryLanguage(file.name, position, kind).then(result => {
        const fixes = result.fixes ?? [];
        if (kind === "organizeImports" && !fixes[0]?.changes.length) { setFormatStatus("Imports are already organized."); return; }
        if (!fixes.length) { setFormatStatus("No TypeScript fixes at the cursor."); return; }
        const choice = kind === "organizeImports" ? "1" : window.prompt("Choose a TypeScript fix:\n" + fixes.map((fix, i) => `${i + 1}. ${fix.description}`).join("\n"), "1");
        if (!choice || !/^\d+$/.test(choice)) return;
        const fix = fixes[Number(choice) - 1];
        if (!fix || (kind !== "organizeImports" && !window.confirm("Apply: " + fix.description + "?"))) return;
        updateProject(project => {
          if (fix.changes.some(change => project.files.find(item => item.name === change.fileName)?.content !== activeProject.files.find(item => item.name === change.fileName)?.content)) return project;
          return { ...project, files: project.files.map(item => {
          const edits = fix.changes.filter(change => change.fileName === item.name).sort((a, b) => b.start - a.start);
          let content = item.content;
          for (const edit of edits) content = content.slice(0, edit.start) + edit.text + content.slice(edit.start + edit.length);
          return edits.length ? { ...item, content } : item;
          }) };
        });
        setFormatStatus(kind === "organizeImports" ? "Organized imports." : "Applied TypeScript fix.");
      }).catch((error: unknown) => setFormatStatus(error instanceof Error ? error.message : "TypeScript fix failed."));
    }}
  />;

  const openWorkbenchPanel = (type: string) => {
    if (playgroundMode && type === "settings") {
      window.dispatchEvent(new Event("lycium-playground-settings"));
      return;
    }
    if (playgroundMode) {
      setPlaygroundMode(false);
      window.setTimeout(() => window.dispatchEvent(new CustomEvent("lycium-workbench-open-panel", { detail: type })), 100);
    } else window.dispatchEvent(new CustomEvent("lycium-workbench-open-panel", { detail: type }));
  };
  const handleActiveWorkbenchPanelChange = useCallback((panelId: string | null, type: string | null) => {
    if (panelId && type === "editor") activeEditorInstanceRef.current = panelId;
  }, []);
  const suspendInactivePreview = React.useCallback(() => {
    if (previewStopped) return;
    setPreviewStopped(true, "inactivity limit");
    setLogs((previous) => [...previous.slice(-49), { level: "warn", text: "Preview suspended after being inactive for 10 minutes. Run it again to resume.", time: new Date().toLocaleTimeString([], { hour12: false }) }]);
  }, [previewStopped]);

  const submitDebugCommand = (command: string) => {
    const time = new Date().toLocaleTimeString([], { hour12: false });
    if (command === "clear") { setLogs([]); return; }
    if (command === "help") {
      setLogs((previous) => [...previous.slice(-49), { level: "log", time, text: "Commands: clear, files, run — or evaluate JavaScript in the preview." }]);
      return;
    }
    if (command === "files") {
      setLogs((previous) => [...previous.slice(-49), { level: "log", time, text: activeProject.files.map((file) => file.name).join("  ") || "No project files." }]);
      return;
    }
    if (command === "run") { triggerRun(); return; }
    iframeRef.current?.contentWindow?.postMessage({ type: "lycium-repl", token: sessionToken, code: command }, "*");
  };

  const problems: CodeStudioProblem[] = [
    ...syntaxDiagnostics.map((diagnostic, index) => ({ id: `syntax-${diagnostic.fileId}-${diagnostic.line}-${index}`, kind: "Syntax", location: `${diagnostic.fileName}:${diagnostic.line}`, message: diagnostic.message, severity: "error" as const, onSelect: () => openSyntaxLocation(diagnostic) })),
    ...projectDiagnostics.map((diagnostic, index) => ({ id: `module-${diagnostic.fileId}-${diagnostic.line}-${index}`, kind: "Module", location: `${diagnostic.fileName}:${diagnostic.line}`, message: diagnostic.message, severity: "error" as const, onSelect: () => openSyntaxLocation(diagnostic) })),
    ...typeDiagnostics.map((diagnostic, index) => ({ id: `type-${diagnostic.fileId}-${diagnostic.code}-${diagnostic.line}-${index}`, kind: `TypeScript ${diagnostic.code}`, location: `${diagnostic.fileName}:${diagnostic.line}:${diagnostic.column}`, message: diagnostic.message, severity: "error" as const, onSelect: () => openSyntaxLocation(diagnostic) })),
    ...logs.filter((entry) => entry.level === "error").map((entry, index) => ({ id: `runtime-${entry.time}-${index}`, kind: "Runtime", location: entry.fileName ? `${entry.fileName}:${entry.line ?? "?"}` : "Preview", message: entry.text, severity: "error" as const, onSelect: () => openConsoleLocation(entry) })),
  ];

  const renderWorkbenchPanel = ({ type, instanceId, visible, onClose }: { type: string; instanceId: string; visible: boolean; onClose: () => void }): React.ReactNode => {
    if (type === "explorer") return <aside className="cp-explorer cp-dock-panel" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const fileId = event.dataTransfer.getData("application/x-lycium-file"); const sourceFolder = event.dataTransfer.getData("application/x-lycium-folder"); if (fileId) moveFileToFolder(fileId, ""); else if (sourceFolder) moveFolderToFolder(sourceFolder, ""); }}>
      <div className="cp-explorer-toolbar">
        <span className="cp-explorer-title">{activeProject.name}</span>
        <button type="button" onClick={() => setShowSearch((value) => !value)} className={`cp-icon-btn ${showSearch ? "is-active" : ""}`} title="Search files" aria-label="Search files"><Search size={13} /></button>
        <button type="button" onClick={() => setShowAddMenu((menu) => !menu)} className="cp-icon-btn" title="New File or Folder" aria-label="New file or folder"><Plus size={13} /></button>
        {showAddMenu && <div className="cp-explorer-add-menu">
          <button type="button" onClick={() => { setShowAddMenu(false); setCreatingFile(true); setNewFileName(""); }}>New File</button>
          <button type="button" onClick={() => { setShowAddMenu(false); setCreatingFolder(true); setNewFolderName(""); }}>New Folder</button>
          <button type="button" onClick={() => { setShowAddMenu(false); fileUploadRef.current?.click(); }}><Upload size={13} />Upload Files</button>
          <button type="button" onClick={() => { setShowAddMenu(false); folderUploadRef.current?.click(); }}><Folder size={13} />Upload Folder</button>
          <button type="button" onClick={() => { setShowAddMenu(false); archiveUploadRef.current?.click(); }}><FolderDown size={13} />Import ZIP</button>
        </div>}
      </div>
      <details className="cp-asset-inspector">
        <summary>Assets and references</summary>
        <p>Literal references only. Dynamic references may not be detected; review before deleting.</p>
        {inspectProjectAssets(activeProject).assets.map(asset => <div key={asset.name}>
          <strong>{asset.name}</strong> · {asset.bytes} bytes
          <small>{asset.references.length ? "Used by " + asset.references.join(", ") : "No literal references found"}</small>
          <CodeStudioAssetPreview name={asset.name} content={activeProject.files.find(file => file.name === asset.name)?.content ?? ""} />
          <button type="button" onClick={() => {
            const destination = window.prompt("Move asset to project path (references will be updated)", asset.name);
            if (!destination || destination === asset.name) return;
            try { const next = moveReferencedAsset(activeProject, asset.name, destination); updateProject(() => next); }
            catch (error) { window.alert(error instanceof Error ? error.message : "Move failed."); }
          }}>Move</button>
          {!asset.references.length && <button type="button" onClick={() => {
            if (!window.confirm("No literal references were found. Dynamic references may still exist. Delete " + asset.name + "?")) return;
            try { const next = removeUnreferencedAsset(activeProject, asset.name); updateProject(() => next); }
            catch (error) { window.alert(error instanceof Error ? error.message : "Delete failed."); }
          }}>Delete</button>}
        </div>)}
        {inspectProjectAssets(activeProject).missing.map(ref => <p key={ref.from + ref.start}>Missing: {ref.literal} in {ref.from}</p>)}
      </details>
      <div className="cp-explorer-toolbar">
        <button type="button" className="cp-btn" onClick={() => { setSelectionMode(!selectionMode); setSelectedPaths([]); }}>{selectionMode ? "Finish selection" : "Select paths"}</button>
        {selectionMode && <><button type="button" disabled={!selectedPaths.length} onClick={() => applySelection("copy")}>Copy</button><button type="button" disabled={!selectedPaths.length} onClick={() => applySelection("move")}>Move</button><button type="button" disabled={!selectedPaths.length} onClick={() => applySelection("delete")}>Delete</button></>}
      </div>
      {showSearch && <section className="cp-project-search" aria-label="Search project files">
        <input autoFocus type="search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search files…" aria-label="Search project files" />
        <div className="cp-search-options"><label><input type="checkbox" checked={searchCaseSensitive} onChange={(event) => setSearchCaseSensitive(event.target.checked)} />Match case</label><label><input type="checkbox" checked={searchRegex} onChange={(event) => setSearchRegex(event.target.checked)} />Regex</label></div>
        <div className="cp-search-replace"><input type="text" value={replaceQuery} onChange={(event) => setReplaceQuery(event.target.value)} placeholder="Replace with…" aria-label="Replace with" /><button type="button" disabled={!searchResults.length} onClick={replaceAllSearchResults}>Replace all</button></div>
        <div className="cp-project-search-results" role="list" aria-live="polite">{searchResults.slice(0, 100).map((result) => <button type="button" role="listitem" key={`${result.file.id}-${result.from}`} onClick={() => openSearchResult(result)}><strong>{result.file.name}:{result.line}</strong><span>{result.snippet}</span></button>)}{searchQuery.trim() && !searchResults.length && <small>No matches</small>}</div>
      </section>}
      <input ref={fileUploadRef} hidden type="file" multiple onChange={(event) => { void uploadFiles(event.currentTarget.files); event.currentTarget.value = ""; }} />
      <input ref={(node) => { folderUploadRef.current = node; node?.setAttribute("webkitdirectory", ""); }} hidden type="file" multiple onChange={(event) => { void uploadFiles(event.currentTarget.files); event.currentTarget.value = ""; }} />
      <input ref={archiveUploadRef} hidden type="file" accept=".zip,application/zip" onChange={(event) => { void importArchive(event.currentTarget.files?.[0]).catch((error: unknown) => window.alert(error instanceof Error ? error.message : "The ZIP archive could not be imported.")); event.currentTarget.value = ""; }} />
      {creatingFolder && <input className="cp-explorer-create-input" type="text" autoFocus placeholder="src" value={newFolderName} onChange={(event) => setNewFolderName(event.target.value)} onBlur={commitNewFolder} onKeyDown={(event) => { if (event.key === "Enter") commitNewFolder(); if (event.key === "Escape") { setCreatingFolder(false); setNewFolderName(""); } }} />}
      {creatingFile && <input className="cp-explorer-create-input" type="text" autoFocus placeholder="src/utils.js" value={newFileName} onChange={(event) => setNewFileName(event.target.value)} onBlur={commitNewFile} onKeyDown={(event) => { if (event.key === "Enter") commitNewFile(); if (event.key === "Escape") { setCreatingFile(false); setNewFileName(""); } }} />}
      <div className="cp-explorer-tree" role="tree" aria-label="Project files" onKeyDown={(event) => {
        if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        const controls = [...event.currentTarget.querySelectorAll<HTMLButtonElement>(".cp-file-btn")];
        const current = controls.indexOf(event.target as HTMLButtonElement);
        if (current < 0 || !controls.length) return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          const button = event.target as HTMLButtonElement;
          const node = button.closest<HTMLElement>(".cp-folder-node");
          if (event.key === "ArrowRight" && node) {
            if (button.getAttribute("aria-expanded") === "false") button.click();
            else node.querySelector<HTMLElement>("[role=group] .cp-file-btn")?.focus();
          } else if (event.key === "ArrowLeft") {
            if (node && button.getAttribute("aria-expanded") === "true") button.click();
            else node?.parentElement?.closest<HTMLElement>(".cp-folder-node")?.querySelector<HTMLElement>(":scope > .cp-folder-row .cp-folder-button")?.focus();
          }
          return;
        }
        event.preventDefault();
        const next = event.key === "Home" ? 0 : event.key === "End" ? controls.length - 1 : (current + (event.key === "ArrowDown" ? 1 : -1) + controls.length) % controls.length;
        controls[next]?.focus();
      }}>
        {(activeProject.folders ?? []).filter((folder) => !folder.includes("/")).map((folder) => renderFolder(folder))}
        {files.filter((file) => !(activeProject.folders ?? []).some((folder) => file.name.startsWith(`${folder}/`))).map((file) => <div key={file.id} className="cp-file-row" role="treeitem" aria-selected={activeFile.id === file.id}>
          {selectionMode && <input type="checkbox" aria-label={`Select file ${file.name}`} checked={selectedPaths.includes(file.name)} onChange={() => togglePathSelection(file.name)} />}
          <button type="button" draggable onDragStart={(event) => { event.dataTransfer.setData("application/x-lycium-file", file.id); event.dataTransfer.effectAllowed = "move"; }} onClick={() => openFile(file.id)} onDoubleClick={() => renameFile(file)} className={`cp-file-btn ${activeFile.id === file.id ? "is-active" : ""}`} title="Drag to move, double-click to rename"><FileIcon name={file.name} /><span>{file.name}{isFileDirty(file) ? " •" : ""}</span></button>
          {renderFileActions(file)}
        </div>)}
      </div>
      <div className="cp-explorer-bottom"><span>{files.length} files · {activeProject.folders?.length ?? 0} folders</span><div><button type="button" onClick={() => setCollapsedFolders({})} title="Expand all folders">Expand all</button><button type="button" onClick={() => setCollapsedFolders(Object.fromEntries((activeProject.folders ?? []).map((folder) => [folder, true])))} title="Collapse all folders">Collapse all</button></div></div>
    </aside>;

    if (type === "editor") return <CodeStudioEditorGroup
      instanceId={instanceId}
      files={files}
      initialFileId={activeFile.id}
      navigation={editorNavigation}
      onRegister={registerEditor}
      onUnregister={unregisterEditor}
      onFocus={focusEditor}
      onActiveFileChange={selectEditorFile}
      isDirty={isFileDirty}
      renderEditor={(file, editorInstanceId, isActive) => renderEditor(file, editorInstanceId, isActive)}
    />;

    if (type === "preview") return <PreviewInactivityGuard visible={visible} onSuspend={suspendInactivePreview}><div className="cp-right-pane cp-dock-panel">
      <PanelToolbar label="Preview controls" className="cp-preview-toolbar">
        <span className={`cp-preview-state${previewStopped ? " is-stopped" : ""}`}><i aria-hidden="true" />{previewStopped ? "Stopped" : "Live"}</span>
        <form className="cp-preview-path" onSubmit={(event) => { event.preventDefault(); navigatePreview(previewPath); }}><input className="cp-preview-location" aria-label="Preview path" value={previewPath} onChange={(event) => setPreviewPath(event.target.value)} onBlur={(event) => navigatePreview(event.target.value)} /></form>
        <PanelIconButton label="Restart Preview" onClick={triggerRun}><RefreshCw size={14} /></PanelIconButton>
        <PanelIconButton label="Stop Preview" onClick={() => setPreviewStopped(true)} disabled={previewStopped}><Square size={13} /></PanelIconButton>
        <PanelOverflowMenu label="Preview tools and settings">
          <button type="button" className="cs-panel-overflow-item" aria-pressed={inspectionMode} onClick={() => { const next = !inspectionMode; setInspectionMode(next); iframeRef.current?.contentWindow?.postMessage({ type: "lycium-inspect-mode", token: sessionToken, enabled: next }, "*"); }}><ScanSearch size={13} />{inspectionMode ? "Stop inspecting" : "Inspect element"}</button>
          <button type="button" className="cs-panel-overflow-item" onClick={() => openWorkbenchPanel("network")}><Network size={13} />Network Inspector{networkEntries.length ? ` (${networkEntries.length})` : ""}</button>
          <button type="button" className="cs-panel-overflow-item" onClick={() => setPreviewDark((dark) => !dark)}><Monitor size={13} />Switch to {previewDark ? "light" : "dark"} canvas</button>
          <button type="button" className="cs-panel-overflow-item" onClick={openStandalonePreview}><ExternalLink size={13} />Open in new tab</button>
          <button type="button" className="cs-panel-overflow-item" onClick={() => setPreviewFullscreen((fullscreen) => !fullscreen)}>{previewFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}{previewFullscreen ? "Exit fullscreen" : "Fullscreen preview"}</button>
        </PanelOverflowMenu>
      </PanelToolbar>
      <div className="cp-preview-wrap" style={{ background: previewDark ? "#101010" : "#e5e5e5" }}>{!previewStopped && <iframe ref={iframeRef} key={runKey} title="Code Studio Preview" sandbox="allow-scripts" srcDoc={srcDoc} className="cp-iframe" style={{ width: viewport }} onLoad={() => { executionHistory.current.transition(executionId.current, "running"); refreshExecutions(); }} />}</div>
      {previewStopped && <div className="cp-preview-stopped"><span>Preview stopped · Run to resume</span><button type="button" className="cp-btn cp-btn-primary" onClick={triggerRun}><Play size={13} />Run preview</button></div>}
    </div></PreviewInactivityGuard>;

    if (type === "debug-console") return <CodeStudioDebugConsole entries={logs} clearOnRun={clearOnRun} onClearOnRunChange={setClearOnRun} onClear={() => setLogs([])} onOpenLocation={openConsoleLocation} onCommand={submitDebugCommand} />;

    if (type === "build-output") return <><CodeStudioBuildOutput entries={buildOutput} buildState={buildState} onClear={() => setBuildOutput([])} onOpenLocation={(entry) => openConsoleLocation({ ...entry, level: "error" })} />
      <details className="cp-history-panel"><summary>Inspect build dependency graph</summary>
        <button type="button" onClick={() => {
          setInspectedBuildGraph(null);
          void import("../../runtime/codeStudioBuild").then(({ buildStudioProject }) => buildStudioProject(activeProject))
            .then(result => { if (result.status === "complete") setInspectedBuildGraph(result.dependencyGraph); else setFormatStatus(result.diagnostics.join("; ")); })
            .catch((error: unknown) => setFormatStatus(String(error)));
        }}>Inspect current build</button>
        {inspectedBuildGraph && <><p>{inspectedBuildGraph.inputs.length} bundled inputs</p>
          {inspectedBuildGraph.inputs.map(input => <details key={input.path}><summary>{input.path} · {input.bytes} bytes</summary>
            {input.imports.map((item, index) => <p key={index}>{item.path} · {item.external ? "external" : item.kind}</p>)}
          </details>)}
          {inspectedBuildGraph.outputs.map(output => <p key={output.path}>Output: {output.path} · {output.bytes} bytes</p>)}
        </>}
      </details>
      <details className="cp-history-panel"><summary>Multiple entry builds</summary>
        {activeProject.files.filter(file => /\.[cm]?[jt]sx?$/.test(file.name) && !file.content.startsWith("data:")).map(file => <label key={file.id}>
          <input type="checkbox" checked={selectedBuildEntries.includes(file.name)} onChange={event => {
            const checked = event.target.checked;
            setSelectedBuildEntries(previous => checked ? [...previous, file.name] : previous.filter(name => name !== file.name));
          }} />{file.name}
        </label>)}
        <button type="button" disabled={buildingEntries || !selectedBuildEntries.length || selectedBuildEntries.length > 12} onClick={() => {
          setBuildingEntries(true); setEntryBuildResults([]);
          void import("../../runtime/codeStudioBuild").then(({ buildStudioEntries }) => buildStudioEntries(activeProject, selectedBuildEntries))
            .then(setEntryBuildResults).catch((error: unknown) => setEntryBuildResults([{ entry: "Build", status: "failed", durationMs: 0, diagnostics: [String(error)] }]))
            .finally(() => setBuildingEntries(false));
        }}>Build selected entries</button>
        {entryBuildResults.map(result => <p key={result.entry}>{result.entry} · {result.status} · {result.durationMs} ms {result.diagnostics.join("; ")}</p>)}
      </details>
      <details className="cp-history-panel"><summary>Execution history ({executions.length})</summary>
        {executions.map(record => <details key={record.id}><summary>{new Date(record.startedAt).toLocaleTimeString()} · {record.entryPoint} · {record.state}</summary>
          <p>{record.id} · {record.reason ?? record.environment}</p>{record.error && <p>{record.error}</p>}
          {record.output.map((entry, index) => <pre key={index}>{entry.level}: {entry.text}</pre>)}
        </details>)}
      </details></>;

    if (type === "problems") return <CodeStudioProblemsPanel problems={problems} serviceError={languageServiceError} />;

    if (type === "network") return <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", minHeight: 0, overflow: "auto" }}><CodeStudioNetworkPanel entries={networkEntries} onClear={() => setNetworkEntries([])} />
      <div className="cp-network-performance" style={{ flex: "0 0 auto", maxHeight: "50%", overflow: "auto", background: "#14161a", color: "#d5d8de", padding: 6 }}>
      <details><summary>Runtime performance events ({performanceEntries.length})</summary>
        <p>Browser-observed navigation, paint and long tasks where supported. Not a CPU profiler.</p>
        <button type="button" onClick={() => setPerformanceEntries([])}>Clear events</button>
        {performanceEntries.map((entry, index) => <p key={index}>{entry.metric} · {entry.name} · {entry.durationMs} ms at {entry.startMs} ms</p>)}
      </details></div></div>;

    if (type === "dom-inspector") return <section className="cp-inspection-result cp-dock-panel" aria-label="DOM Inspector"><header><strong>DOM Inspector</strong><button type="button" className="cp-btn" onClick={() => setInspectionResult(null)}>Clear result</button></header>
      <p>Choose Inspect in the Preview panel, then select an element. Inspection data stays in this browser.</p>{inspectionResult ? <pre>{JSON.stringify(inspectionResult, null, 2)}</pre> : <small>No element selected.</small>}
    </section>;

    if (type === "tests") return <CodeStudioTestsPanel key={activeProject.id} project={activeProject} onLocation={location => {
      const file = files.find(item => item.name === location.fileName);
      if (!file) return;
      openFile(file.id);
      const from = file.content.split("\n").slice(0, location.line - 1).reduce((total, line) => total + line.length + 1, 0) + location.column - 1;
      setSearchSelection({ from, to: from, id: Date.now() });
    }} />;
    if (type === "git") return <CodeStudioGitPanel key={activeProject.id} project={activeProject} onCheckout={async next => {
      await saveProjectSnapshot(activeProject);
      updateProject(() => next); setActiveFileId(next.files[0].id); setRunProject(next);
      setPreviewStopped(false); setRunKey(key => key + 1);
    }} />;
    if (type === "python") return <CodeStudioPythonPanel key={activeProject.id} project={activeProject} onChange={next => updateProject(() => next)} />;
    if (type === "dependencies") return <section className="cp-dependencies cp-dock-panel" aria-label="Dependencies"><header><strong>Preview dependencies</strong><span>{activeProject.packages.length}</span></header>
      <details><summary>Resolution report</summary>
        {inspectStudioDependencies(activeProject).packages.map(item => <p key={item.name}>{item.name} · {item.requested} · {item.resolution} · {item.source}</p>)}
        {inspectStudioDependencies(activeProject).errors.map(error => <p key={error} role="alert">{error}</p>)}
        {(inspectStudioDependencies(activeProject).transitive ?? []).map(dep => <p key={dep.parent + ":" + dep.kind + ":" + dep.name}>
          {dep.parent} → {dep.name}@{dep.requested} · {dep.kind} · {dep.status}
        </p>)}
        <p>CDN declarations are resolved in the browser. No packages are installed.</p>
        {Object.entries(activeProject.browserPackageLock ?? {}).map(([name, entry]) => <p key={name}>{name}@{entry.version} · {entry.license ?? "License not provided"} · direct CDN lock</p>)}
      </details>
      <form onSubmit={event => {
        event.preventDefault(); setResolvingPackages(true); setPackageResolution(""); setPackageResults([]);
        void import("../../runtime/codeStudioBrowserPackages").then(({ discoverBrowserPackages }) => discoverBrowserPackages(packageSearch, AbortSignal.timeout(15000)))
          .then(setPackageResults).catch((error: unknown) => setPackageResolution(error instanceof Error ? error.message : "Search failed."))
          .finally(() => setResolvingPackages(false));
      }}>
        <input aria-label="Search npm packages" value={packageSearch} onChange={event => setPackageSearch(event.target.value)} placeholder="Search npm packages" />
        <button disabled={resolvingPackages || !packageSearch.trim()}>Search</button>
      </form>
      {packageResults.map(pkg => <div key={pkg.name}><strong>{pkg.name}@{pkg.version}</strong> · {pkg.license ?? "License not provided"}
        <small>{pkg.description}</small>
        <button type="button" onClick={() => updateProject(project => ({ ...project, packages: [...project.packages.filter(p => p !== pkg.name && !p.startsWith(pkg.name + "@")), pkg.name + "@" + pkg.version], browserPackageLock: undefined, browserTypeFiles: undefined }))}>Add version</button>
      </div>)}
      <button type="button" disabled={resolvingPackages} onClick={() => {
        const project = activeProject;
        setResolvingPackages(true); setPackageResolution("");
        void import("../../runtime/codeStudioBrowserPackages").then(({ resolveBrowserPackages }) => resolveBrowserPackages(project))
          .then(browserPackageLock => {
            setProjects(current => current.map(item => item.id === project.id && JSON.stringify(item.packages) === JSON.stringify(project.packages) ? { ...item, browserPackageLock, browserTypeFiles: undefined } : item));
            setPackageResolution("Direct browser versions resolved. Save the project to retain the lock.");
          }).catch((error: unknown) => setPackageResolution(error instanceof Error ? error.message : "Resolution failed."))
          .finally(() => setResolvingPackages(false));
      }}>{resolvingPackages ? "Resolving…" : "Resolve and lock browser versions"}</button>
      <button type="button" disabled={resolvingPackages || !Object.keys(activeProject.browserPackageLock ?? {}).length} onClick={() => {
        const project = activeProject;
        setResolvingPackages(true); setPackageResolution("");
        void import("../../runtime/codeStudioBrowserPackages").then(({ fetchBrowserTypeFiles }) =>
          fetchBrowserTypeFiles(project.browserPackageLock ?? {}, AbortSignal.timeout(30000)))
          .then(browserTypeFiles => {
            setProjects(current => current.map(item => item.id === project.id && item.browserPackageLock === project.browserPackageLock ? { ...item, browserTypeFiles } : item));
            setPackageResolution("Read-only declaration snapshots downloaded.");
          }).catch((error: unknown) => setPackageResolution(error instanceof Error ? error.message : "Declaration download failed."))
          .finally(() => setResolvingPackages(false));
      }}>Download package types</button>
      {packageResolution && <p role="status">{packageResolution}</p>}
      <p>These packages are resolved by the preview import map. Package installation and arbitrary npm scripts are not available in this browser runtime.</p>
      {activeProject.packages.map((pkg) => <div key={pkg}><code>{pkg}</code><button type="button" onClick={() => updateProject((project) => ({ ...project, packages: project.packages.filter((entry) => entry !== pkg) }))} aria-label={`Remove ${pkg}`}>Remove</button></div>)}
      {addingPkg ? <form onSubmit={(event) => { event.preventDefault(); commitNewPkg(); }}><input autoFocus value={newPkgName} onChange={(event) => setNewPkgName(event.target.value)} onBlur={commitNewPkg} placeholder="package-name" aria-label="New package name" /></form> : <button type="button" onClick={() => { setAddingPkg(true); setNewPkgName(""); }}>+ Add package</button>}
    </section>;

    if (type === "history") return <section className="cp-history-panel cp-dock-panel" aria-label="Project History"><header><strong>Project History</strong><button type="button" className="cp-btn" onClick={() => { void saveSnapshot().catch(() => setSaveState("error")); }}>Save snapshot</button></header>
      <p>Up to ten local snapshots are kept for this project. Restore creates a new working copy in the current editor.</p>
      {snapshots.length ? snapshots.map((snapshot) => <article key={snapshot.id}><span>{new Date(snapshot.createdAt).toLocaleString()}</span><div><button type="button" onClick={() => setCompareSnapshotId((current) => current === snapshot.id ? null : snapshot.id)}>{compareSnapshotId === snapshot.id ? "Hide diff" : "Compare"}</button><button type="button" onClick={() => restoreSnapshot(snapshot)}>Restore</button></div>{compareSnapshotId === snapshot.id && <div className="cp-snapshot-diff">{snapshotDiff.length ? snapshotDiff.map((change) => <code key={change.name}>{change.kind}: {change.name}</code>) : <small>No file changes.</small>}</div>}</article>) : <small>No snapshots yet.</small>}
    </section>;

    if (type === "search") return <section className="cp-search-panel cp-dock-panel" aria-label="Project Search"><header><strong>Project Search</strong><label><input type="checkbox" checked={searchCaseSensitive} onChange={(event) => setSearchCaseSensitive(event.target.checked)} />Match case</label><label><input type="checkbox" checked={searchRegex} onChange={(event) => setSearchRegex(event.target.checked)} />Regex</label></header>
      <input type="search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search all project files…" aria-label="Search all project files" /><div className="cp-search-replace"><input type="text" value={replaceQuery} onChange={(event) => setReplaceQuery(event.target.value)} placeholder="Replace with…" aria-label="Replace with" /><button type="button" disabled={!searchResults.length} onClick={replaceAllSearchResults}>Replace all</button></div>
      <div className="cp-project-search-results" role="list" aria-live="polite">{searchResults.slice(0, 200).map((result) => <button type="button" role="listitem" key={`${result.file.id}-${result.from}`} onClick={() => openSearchResult(result)}><strong>{result.file.name}:{result.line}</strong><span>{result.snippet}</span></button>)}{searchQuery.trim() && !searchResults.length && <small>No matches</small>}</div>
    </section>;

    if (type === "settings") return <section className="cp-settings-panel cp-dock-panel" aria-label="Project Settings"><header><strong>Project Settings</strong></header>
      <label><input type="checkbox" checked={autoRun} onChange={(event) => setAutoRun(event.target.checked)} /> Auto-run preview after edits</label><label><input type="checkbox" checked={wordWrap} onChange={(event) => setWordWrap(event.target.checked)} /> Word wrap</label>
      <label>Editor theme <select value={editorTheme} onChange={(event) => setEditorTheme(event.target.value as "dark" | "light")}><option value="dark">Dark</option><option value="light">Light</option></select></label>
      <label>Font size <select value={fontSize} onChange={(event) => setFontSize(Number(event.target.value))}>{[12, 13, 14, 16].map((size) => <option key={size} value={size}>{size}px</option>)}</select></label>
      <label>Indentation <select value={indentSize} onChange={event => setIndentSize(Number(event.target.value))}>{[2, 4, 8].map(size => <option key={size} value={size}>{size} spaces</option>)}</select></label>
      <label>Preview viewport <select value={viewport} onChange={(event) => setViewport(event.target.value as typeof viewport)}><option value="100%">Responsive</option><option value="768px">Tablet · 768px</option><option value="375px">Mobile · 375px</option></select></label>
      <label><input type="checkbox" checked={Boolean(activeProject.tailwind)} onChange={(event) => updateProject((project) => ({ ...project, tailwind: event.target.checked }))} /> Tailwind CDN in preview</label>
      <label>Entry file <select value={activeProject.entryFile ?? activeProject.files.find((file) => file.lang === "js")?.name ?? ""} onChange={(event) => updateProject((project) => ({ ...project, entryFile: event.target.value || undefined }))} disabled={!activeProject.files.some((file) => file.lang === "js")}>{activeProject.files.filter((file) => file.lang === "js" && !file.content.startsWith("data:")).map((file) => <option key={file.id} value={file.name}>{file.name}</option>)}</select></label>
      <small>{CODE_STUDIO_CAPABILITIES.runtime} · {CODE_STUDIO_CAPABILITIES.security}</small>
    </section>;

    if (type === "terminal") return <CodeStudioTerminal project={activeProject} onProjectChange={(nextProject) => updateProject(() => nextProject)} />;

    if (type === "diff-review") return <section className="cp-change-review-panel cp-dock-panel" aria-label="Change Review"><header><strong>{pendingReview ? `Review proposed changes (${pendingReview.changes.length})` : "Change Review"}</strong>{pendingReview && <button type="button" className="cp-btn" onClick={() => setPendingReview(null)}>Reject all</button>}</header>
      {pendingReview ? <><nav>{pendingReview.changes.map((change, index) => <button type="button" key={change.path} className={`cp-btn ${reviewIndex === index ? "cp-btn-active" : ""}`} onClick={() => setReviewIndex(index)}>{change.path}</button>)}</nav>{pendingReview.changes[reviewIndex] && <><CodeStudioDiffReview before={pendingReview.changes[reviewIndex].before} after={pendingReview.changes[reviewIndex].after} /><footer><button type="button" className="cp-btn" onClick={() => { const next = pendingReview.changes.filter((_, index) => index !== reviewIndex); setReviewIndex(Math.min(reviewIndex, Math.max(0, next.length - 1))); setPendingReview(next.length ? { ...pendingReview, changes: next } : null); }}>Reject file</button><button type="button" className="cp-btn cp-btn-primary" onClick={() => { const proposal = pendingReview.changes[reviewIndex]; const project = projectsRef.current.find((item) => item.id === pendingReview.projectId); const current = project?.files.find((file) => file.name === proposal.path)?.content ?? ""; if (!project || current !== proposal.before) { window.alert("This file changed after the proposal was created. Ask the agent to review the latest version."); return; } setProjects((previous) => previous.map((item) => item.id !== pendingReview.projectId ? item : { ...item, files: item.files.some((file) => file.name === proposal.path) ? item.files.map((file) => file.name === proposal.path ? { ...file, content: proposal.after } : file) : [...item.files, { id: crypto.randomUUID(), name: proposal.path, lang: inferLang(proposal.path), content: proposal.after }] })); const next = pendingReview.changes.filter((_, index) => index !== reviewIndex); setReviewIndex(Math.min(reviewIndex, Math.max(0, next.length - 1))); setPendingReview(next.length ? { ...pendingReview, changes: next } : null); }}>Accept file</button></footer></>}</> : <p>No proposed changes waiting for review.</p>}
    </section>;
    return <section className="cp-empty-panel cp-dock-panel" aria-label="Workspace panel"><span>Panel is unavailable.</span><button type="button" onClick={onClose}>Close</button></section>;
  };

  if (!projectsLoaded) return <div role="status" className="cp-loading">Loading local projects…</div>;

  return (
    <div className="cp-ide">
      {pythonAgentMounted && <CodeStudioPythonAgent ref={attachPythonAgent} />}
      {pendingShared && (
        <div className="cp-toolbar" style={{ background: "#1e293b", borderBottom: "1px solid #3b82f6" }}>
          <span style={{ fontSize: "12px" }}>Shared project detected ({pendingShared.files.length} files). Review before running untrusted code.</span>
          <div className="cp-toolbar-group">
            <button type="button" onClick={() => { void previewSharedProject(); }} className="cp-btn">Preview read-only</button>
            <button type="button" onClick={() => { setProjects((prev) => [...prev, pendingShared]); setActiveProjectId(pendingShared.id); setActiveFileId(pendingShared.files[0]?.id ?? "html"); setPendingShared(null); }} className="cp-btn cp-btn-primary">
              Save Copy &amp; Run
            </button>
            <button type="button" onClick={() => setPendingShared(null)} className="cp-btn">Dismiss</button>
          </div>
        </div>
      )}

      {tabConflict && <div className="cp-toolbar cp-tab-conflict" role="alert">
        <span>{tabConflict.incoming ? `Both tabs changed “${tabConflict.current.name}”. Choose which version to keep.` : `This tab changed “${tabConflict.current.name}”, which the other tab deleted.`}</span>
        <div className="cp-toolbar-group"><button type="button" className="cp-btn" onClick={() => resolveTabConflict(false)}>Keep this tab</button><button type="button" className="cp-btn cp-btn-primary" onClick={() => resolveTabConflict(true)}>{tabConflict.incoming ? "Use other tab" : "Accept deletion"}</button></div>
      </div>}

      {showStartScreen && <div className="cp-start-screen" role="dialog" aria-modal="true" aria-label="Create a Code Studio project">
        <section><span className="cp-start-eyebrow">CODE STUDIO</span><h2>Start a project</h2><p>Choose a starter or open a blank workspace. Your projects are saved in this browser.</p>
          <div>{userTemplates.map((template, index) => <button type="button" key={`user-${index}`} onClick={() => openProjectCopy(template)}><FileCode2 size={18} /><strong>{template.name}</strong><small>Personal template</small></button>)}
            {Object.entries(PRESETS).map(([key, preset]) => <button type="button" key={key} onClick={() => createStarterProject(key)}><FileCode2 size={18} /><strong>{preset.label}</strong><small>{preset.description ?? "HTML · CSS · JavaScript"}</small></button>)}
            <button type="button" onClick={() => createStarterProject("blank")}><Plus size={18} /><strong>Blank project</strong><small>Start with empty HTML, CSS and JavaScript</small></button>
          </div><button type="button" className="cp-btn" onClick={() => setShowStartScreen(false)}>Continue with sample</button>
        </section>
      </div>}

      {readOnlySharePreview && <div className="cp-readonly-preview" role="dialog" aria-modal="true" aria-label="Read-only shared project preview">
        <section><header><strong>{readOnlySharePreview.name} · Read-only preview</strong><button type="button" className="cp-btn" onClick={() => setReadOnlySharePreview(null)}>Close</button></header><iframe title={`${readOnlySharePreview.name} read-only preview`} sandbox="allow-scripts" srcDoc={readOnlySharePreview.srcDoc} /></section>
      </div>}

      {quickOpen && <div className="cp-quick-open-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setQuickOpen(false); }}>
        <section className="cp-quick-open" role="dialog" aria-modal="true" aria-label={quickOpenMode === "files" ? "Open file" : "Command palette"}>
          <input autoFocus type="search" value={quickOpenQuery} onChange={(event) => { setQuickOpenQuery(event.target.value); setQuickOpenIndex(0); }} onKeyDown={(event) => {
            if (event.key === "Escape") setQuickOpen(false);
            else if (event.key === "ArrowDown" && quickOpenItems.length) { event.preventDefault(); setQuickOpenIndex((index) => (index + 1) % quickOpenItems.length); }
            else if (event.key === "ArrowUp" && quickOpenItems.length) { event.preventDefault(); setQuickOpenIndex((index) => (index - 1 + quickOpenItems.length) % quickOpenItems.length); }
            else if (event.key === "Enter" && quickOpenItems[quickOpenIndex]) { event.preventDefault(); quickOpenItems[quickOpenIndex].run(); setQuickOpen(false); }
          }} placeholder={quickOpenMode === "files" ? "Type a file name…" : "Type a command…"} aria-label={quickOpenMode === "files" ? "Filter project files" : "Filter commands"} />
          <div role="listbox" aria-label={quickOpenMode === "files" ? "Project files" : "Commands"}>
            {quickOpenItems.map((item, index) => <button type="button" role="option" aria-selected={index === quickOpenIndex} key={item.id} onMouseEnter={() => setQuickOpenIndex(index)} onClick={() => { item.run(); setQuickOpen(false); }}>
              {quickOpenMode === "files" ? <FileIcon name={item.label} /> : <Search size={13} />}
              <span>{item.label}</span><small>{item.detail}</small>
            </button>)}
          </div>
        </section>
      </div>}

      <div className={`cp-toolbar ${playgroundMode ? "cp-playground-toolbar" : ""}`}>
        <div className="cp-toolbar-group">
          <div className="cp-segmented" role="group" aria-label="Workspace mode">
            <button type="button" className={playgroundMode ? "is-active" : ""} aria-pressed={playgroundMode} onClick={() => setPlaygroundMode(true)}>Simple</button>
            <button type="button" className={!playgroundMode ? "is-active" : ""} aria-pressed={!playgroundMode} onClick={() => setPlaygroundMode(false)}>Advanced</button>
          </div>
          <button type="button" className="cp-btn" onClick={() => setShowStartScreen(true)}>Templates</button>
          <button type="button" className="cp-btn" onClick={() => playgroundImportRef.current?.click()}>Import</button>
          <input ref={playgroundImportRef} hidden type="file" accept=".html,.htm,.zip" onChange={event => {
            const file = event.currentTarget.files?.[0]; event.currentTarget.value = "";
            if (file) void importPlayground(file).then(openProjectCopy).catch(error => setLectureDemoStatus(error instanceof Error ? error.message : "Import failed."));
          }} />
          {!playgroundMode && <button type="button" onClick={() => openWorkbenchPanel("explorer")} className="cp-icon-btn" title="Open Explorer" aria-label="Open Explorer">
            <PanelLeft size={15} />
          </button>}
          <select value={activeProject.id} onChange={(e) => { setActiveProjectId(e.target.value); const np = projects.find((p) => p.id === e.target.value); if (np?.files[0]) setActiveFileId(np.files[0].id); }} className="cp-select" aria-label="Select project">
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button type="button" onClick={() => { const name = window.prompt("New project name:", `Project ${projects.length + 1}`); if (!name?.trim()) return; const proj = makeProject(name.trim(), "blank"); setProjects((p) => [...p, proj]); setActiveProjectId(proj.id); setActiveFileId(proj.files[0].id); }} className="cp-icon-btn" title="New Project" aria-label="New Project">
            <Plus size={15} />
          </button>
          <button type="button" onClick={() => setShowProjectMenu((m) => !m)} className={`cp-icon-btn ${showProjectMenu ? "is-active" : ""}`} title="Project Options" aria-label="Project Options">
            <MoreHorizontal size={15} />
          </button>
        </div>

        <div className="cp-toolbar-group">
          <div className="cp-segmented" role="group" aria-label="Preview viewport">
            <button type="button" onClick={() => setViewport("100%")} className={`cp-icon-btn ${viewport === "100%" ? "is-active" : ""}`} title="Desktop"><Monitor size={14} /></button>
            <button type="button" onClick={() => setViewport("768px")} className={`cp-icon-btn ${viewport === "768px" ? "is-active" : ""}`} title="Tablet"><Tablet size={14} /></button>
            <button type="button" onClick={() => setViewport("375px")} className={`cp-icon-btn ${viewport === "375px" ? "is-active" : ""}`} title="Mobile"><Smartphone size={14} /></button>
          </div>
          <button type="button" onClick={() => openWorkbenchPanel("settings")} className="cp-icon-btn" title="Project Settings" aria-label="Project Settings">
            <Settings size={15} />
          </button>
          {!playgroundMode && <><button type="button" onClick={() => openWorkbenchPanel("problems")} className="cp-icon-btn" title="Problems" aria-label="Open Problems panel"><Bug size={15} /></button>
          <button type="button" onClick={() => { void publishDemoRef.current?.().catch((error: unknown) => setLectureDemoStatus(error instanceof Error ? error.message : "Could not create a lecture demo.")); }} className="cp-btn" title="Save project versions as a Slideshow-ready interactive code demonstration">Lecture demo</button>
          <button type="button" onClick={() => setShowCapabilities((visible) => !visible)} className={`cp-btn ${showCapabilities ? "cp-btn-active" : ""}`} title="Show the supported language, runtime, and security manifest">Runtime</button>
          <button type="button" onClick={requestFormat} className="cp-icon-btn" title={formatStatus || "Format current file (Ctrl/Cmd+Shift+F)"} aria-label="Format current file" disabled={!activeFile || activeFile.content.startsWith("data:")}>
            <AlignLeft size={15} />
          </button>
          <button type="button" onClick={() => { setQuickOpenMode("commands"); setQuickOpenQuery(""); setQuickOpenIndex(0); setQuickOpen(true); }} className="cp-icon-btn" title="Command Palette (Ctrl/Cmd+Shift+P)" aria-label="Open command palette"><Command size={15} /></button></>}
          <button type="button" className="cp-btn" onClick={() => { void saveNow(); }}>Save</button>
          {!playgroundMode && <button type="button" className="cp-btn" onClick={() => downloadArchive(activeProject.name, activeProject.files, activeProject.folders ?? [])}>Source ZIP</button>}
          <button type="button" className="cp-btn" onClick={() => {
            void buildPlaygroundExport(activeProject).then(({ html, readme }) => {
              const exportFiles: SandboxProject["files"] = [
                ...activeProject.files.map(f => ({ ...f, name: `src/${f.name}` })),
                { id: "dist", name: "dist/index.html", lang: "html", content: html },
                { id: "config", name: "playground.json", lang: "js", content: JSON.stringify(activeProject, null, 2) },
                { id: "readme", name: "README.md", lang: "html", content: readme },
              ];
              downloadArchive(activeProject.name, exportFiles);
            }).catch(error => window.alert(error instanceof Error ? error.message : "Export failed."));
          }}>Export build</button>
          <button type="button" onClick={async () => { try { const enc = btoa(encodeURIComponent(JSON.stringify({ version: 1, project: activeProject }))); if (enc.length > 16000) { setLectureDemoStatus("Project is too large for a share link. Export a ZIP instead."); return; } await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}#code=${enc}`); setShared(true); setTimeout(() => setShared(false), 1500); } catch { setLectureDemoStatus("Could not copy the share link."); } }} className="cp-btn" style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
            <Share2 size={13} />{shared ? "Copied!" : "Share"}
          </button>
          <button type="button" onClick={triggerRun} className="cp-btn cp-btn-primary" style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
            <Play size={13} />Run
          </button>
        </div>
      </div>

      {showProjectMenu && (
        <div className="cp-toolbar" style={{ background: "#121212", padding: "6px 12px" }}>
          <div className="cp-toolbar-group">
            <select onChange={(event) => loadProjectTemplate(event.target.value)} defaultValue="" className="cp-select">
              <option value="" disabled>Load Template...</option>
              {Object.entries(PRESETS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
            <details className="cp-embed-options"><summary>Embed example</summary>
              <label>View <select value={embedView} onChange={e => setEmbedView(e.target.value as typeof embedView)}><option value="split">Editor and results</option><option value="editor">Editor only</option><option value="results">Results only</option></select></label>
              <label><input type="checkbox" checked={embedReadOnly} onChange={e => setEmbedReadOnly(e.target.checked)} /> Read-only</label>
              <label><input type="checkbox" checked={!embedReadOnly && embedSaveWork} disabled={embedReadOnly} onChange={e => setEmbedSaveWork(e.target.checked)} /> Save learner work on this device</label>
              <button type="button" className="cp-btn" onClick={() => {
                const artifact = createCodeStudioArtifact(activeProject);
                artifact.mode = embedView === "editor" ? "editable" : embedView;
                artifact.permissions.edit = !embedReadOnly;
                artifact.persistence = { saveLearnerWork: !embedReadOnly && embedSaveWork };
                const encoded = btoa(encodeURIComponent(JSON.stringify(artifact)));
                if (encoded.length > 16000) { setLectureDemoStatus("Project is too large for an embed link. Export a build instead."); return; }
                const url = new URL(browserPathForRoute("/embed/code-studio"), window.location.origin);
                url.searchParams.set("view", embedView); url.searchParams.set("readonly", embedReadOnly ? "1" : "0"); url.hash = `code=${encoded}`;
                const snippet = `<iframe src="${url.href.replace(/&/g, "&amp;")}" title="Code Studio example" loading="lazy" width="100%" height="480"></iframe>`;
                void navigator.clipboard.writeText(snippet).then(() => setLectureDemoStatus("Embed code copied. It includes your project source.")).catch(() => setLectureDemoStatus("Could not copy embed code."));
              }}>Copy embed code</button>
            </details>
            <button type="button" className="cp-btn" onClick={() => { setShowCompiledSource(true); setShowProjectMenu(false); }}>Inspect compiled source</button>
            <button type="button" className="cp-btn" onClick={saveAsTemplate}>Save as template</button>
            <button type="button" className="cp-btn" onClick={() => { const name = window.prompt("Project name:", activeProject.name); if (name?.trim()) updateProject(p => ({ ...p, name: name.trim() })); }}>Rename</button>
            <button type="button" className="cp-btn" onClick={() => {
              void buildPlaygroundExport(activeProject).then(({ html }) => navigator.clipboard.writeText(html)).then(() => setLectureDemoStatus("Browser-ready HTML copied.")).catch(error => setLectureDemoStatus(error instanceof Error ? error.message : "Copy failed."));
            }}>Copy compiled HTML</button>
            <button type="button" className="cp-btn" onClick={() => {
              void buildPlaygroundExport(activeProject).then(({ compiled }) => navigator.clipboard.writeText(compiled.files.filter(f => f.lang === "css").map(f => f.content).join("\n"))).then(() => setLectureDemoStatus("Compiled CSS copied.")).catch(error => setLectureDemoStatus(error instanceof Error ? error.message : "Copy failed."));
            }}>Copy compiled CSS</button>
            <button type="button" className="cp-btn" onClick={() => {
              void buildPlaygroundExport(activeProject).then(({ compiled }) => navigator.clipboard.writeText(compiled.files.filter(f => f.lang === "js").map(f => f.content).join("\n"))).then(() => setLectureDemoStatus("Compiled JavaScript copied.")).catch(error => setLectureDemoStatus(error instanceof Error ? error.message : "Copy failed."));
            }}>Copy compiled JS</button>
            <label className="cp-autorun"><input type="checkbox" checked={autoSave} onChange={e => setAutoSave(e.target.checked)} /> Autosave</label>
            <label className="cp-autorun"><input type="checkbox" checked={formatOnSave} onChange={e => setFormatOnSave(e.target.checked)} /> Format on manual save</label>
            <label className="cp-autorun"><input type="checkbox" checked={autoRun} onChange={e => setAutoRun(e.target.checked)} /> Auto-run</label>
            <label>Debounce (ms) <input type="number" min="100" max="5000" step="100" value={debounceMs} onChange={e => setDebounceMs(Math.max(100, Math.min(5000, Number(e.target.value) || 100)))} /></label>
            <label className="cp-autorun"><input type="checkbox" checked={Boolean(activeProject.tailwind)} onChange={(e) => updateProject((p) => ({ ...p, tailwind: e.target.checked }))} />Tailwind CSS</label>
            <button type="button" onClick={() => { const copy = { ...activeProject, id: crypto.randomUUID(), name: `${activeProject.name} (Copy)`, files: activeProject.files.map((f) => ({ ...f })) }; setProjects((p) => [...p, copy]); setActiveProjectId(copy.id); setShowProjectMenu(false); }} className="cp-btn">Duplicate</button>
            <button type="button" onClick={() => downloadArchive(activeProject.name, files, activeProject.folders ?? [])} className="cp-btn" disabled={!files.length}>Download Project ZIP</button>
            <button type="button" onClick={() => setShowHistory((visible) => !visible)} className="cp-btn"><History size={13} />Versions ({snapshots.length})</button>
            <button type="button" onClick={() => { void saveSnapshot().catch(() => setSaveState("error")); }} className="cp-btn">Save Snapshot</button>
            {projects.length > 1 && <button type="button" onClick={() => { if (!window.confirm(`Delete "${activeProject.name}"? You can restore it from trash.`)) return; const deletedProjectId = activeProject.id; const next = projects.filter((p) => p.id !== deletedProjectId); setSaveState("saving"); void saveSandboxProjects(next).then(() => { setDeletedProjects(old => [structuredClone(activeProject), ...old.filter(p => p.id !== deletedProjectId)].slice(0, 10)); setProjects(next); setActiveProjectId(next[0].id); setActiveFileId(next[0].files[0]?.id ?? ""); setRunProject(next[0]); setShowProjectMenu(false); setSaveState("saved"); }).catch(() => setSaveState("error")); }} className="cp-btn">Delete</button>}
          </div>
          {deletedProjects.length > 0 && <section aria-label="Deleted projects" className="cp-snapshot-list">
            <strong>Deleted projects</strong>
            {deletedProjects.map(p => <div key={p.id}><span>{p.name}</span><button type="button" onClick={() => {
              setProjects(old => [...old.filter(existing => existing.id !== p.id), structuredClone(p)]); setActiveProjectId(p.id);
              setActiveFileId(p.files[0]?.id ?? ""); setRunProject(p);
              setPreviewStopped(false); setRunKey(key => key + 1);
              setDeletedProjects(old => old.filter(item => item.id !== p.id)); setShowProjectMenu(false);
            }}>Restore project</button></div>)}
          </section>}
          <button type="button" onClick={() => setShowProjectMenu(false)} className="cp-btn">Close</button>
          {showHistory && <div className="cp-snapshot-list" aria-label="Project versions">
            {snapshots.length ? snapshots.map((snapshot) => <div key={snapshot.id}>
              <span>{new Date(snapshot.createdAt).toLocaleString()}</span>
              <button type="button" onClick={() => setCompareSnapshotId((current) => current === snapshot.id ? null : snapshot.id)}>{compareSnapshotId === snapshot.id ? "Hide diff" : "Compare"}</button>
              <button type="button" onClick={() => restoreSnapshot(snapshot)}>Restore</button>
            </div>) : <small>No saved versions yet.</small>}
            {comparisonSnapshot && <section className="cp-snapshot-diff" aria-label="Snapshot differences">
              <strong>Current project vs {new Date(comparisonSnapshot.createdAt).toLocaleString()}</strong>
              {snapshotDiff.length ? snapshotDiff.map((change) => <div key={change.name} data-kind={change.kind.toLowerCase()}><span>{change.kind}</span><code>{change.name}</code></div>) : <small>No file changes.</small>}
            </section>}
          </div>}
        </div>
      )}

      {showCapabilities && <section className="cp-capability-panel" aria-label="Runtime capabilities">
        <header><strong>Runtime capabilities</strong><button type="button" className="cp-btn" onClick={() => setShowCapabilities(false)}>Close</button></header>
        <fieldset><legend>Agent permissions for this project</legend>
          <p>Execution can access the network. Grants last for this workspace session.</p>
          {AGENT_PERMISSIONS.map(permission => <label key={permission} style={{ display: "block" }}>
            <input type="checkbox" checked={agent.current.permissions(activeProject.id).includes(permission)}
              onChange={event => { agent.current.setPermission(activeProject.id, permission, event.target.checked); setAgentRevision(value => value + 1); }} /> {permission}
          </label>)}
          <details><summary>Agent activity</summary>{agent.current.history().map((entry, index) => <p key={index}>{entry.operation} · {entry.outcome} · {new Date(entry.time).toLocaleTimeString()}</p>)}</details>
        </fieldset>
        <div><p><b>Runtime</b><span>{CODE_STUDIO_CAPABILITIES.runtime}</span></p><p><b>Browser runtime</b><span>{CODE_STUDIO_CAPABILITIES.languages.browserRuntime.join(" · ")}</span></p><p><b>Transformed</b><span>{CODE_STUDIO_CAPABILITIES.languages.transformed.join(" · ")}</span></p><p><b>Editor only</b><span>{CODE_STUDIO_CAPABILITIES.languages.editorOnly.join(" · ")}</span></p><p><b>Frameworks</b><span>{CODE_STUDIO_CAPABILITIES.frameworks.join(" · ")}</span></p><p><b>Compilation</b><span>{CODE_STUDIO_CAPABILITIES.compilation}</span></p><p><b>Project intelligence</b><span>{CODE_STUDIO_CAPABILITIES.projectIntelligence}</span></p><p><b>Agent interface</b><span>{CODE_STUDIO_CAPABILITIES.agentInterface}</span></p><p><b>Browser APIs</b><span>{CODE_STUDIO_CAPABILITIES.browserApis.join(" · ")}</span></p><p><b>Security</b><span>{CODE_STUDIO_CAPABILITIES.security}</span></p><p><b>Limits</b><span>{CODE_STUDIO_CAPABILITIES.limitations.join(" · ")}</span></p></div>
      </section>}

      {languageLocations.length > 0 && <section className="cp-capability-panel" aria-label="Symbol locations">
        <header><strong>Symbol locations</strong><button type="button" className="cp-btn" onClick={() => setLanguageLocations([])}>Close</button></header>
        {languageLocations.map((location, index) => <button type="button" className="cp-btn" key={index} onClick={() => {
          openFile(location.fileId); setSearchSelection({ from: location.start, to: location.start + location.length, id: Date.now() }); setLanguageLocations([]);
        }}>{location.name ?? location.fileName} · {location.line}:{location.column}</button>)}
      </section>}
      {showCompiledSource && <CodeStudioCompiledSource project={activeProject} onClose={() => setShowCompiledSource(false)} />}
      {lectureDemoStatus && <div className="cp-status-toast" role="status"><span>{lectureDemoStatus}</span><button type="button" onClick={() => setLectureDemoStatus("")} aria-label="Dismiss status">×</button></div>}

      {playgroundMode && (["html", "css", "js"] as const).some(lang => activeProject.files.filter(file => file.lang === lang && !file.content.startsWith("data:")).length > 1) && <div className="cp-status-toast" role="status"><span>Simple mode shows one file per language. Switch to Advanced to edit the full project; all files are preserved.</span><button type="button" onClick={() => setPlaygroundMode(false)}>Open Advanced</button></div>}
      {playgroundMode ? <CodeStudioPlayground resourceStates={resourceStates} project={activeProject} update={updateProject} renderEditor={renderEditor}
        error={previewError} onDismissError={() => setPreviewError("")}
        preview={renderWorkbenchPanel({ type: "preview", instanceId: "playground-preview", visible: true, onClose: () => undefined })}
        consolePanel={renderWorkbenchPanel({ type: "debug-console", instanceId: "playground-console", visible: true, onClose: () => undefined })}
        fullscreen={() => { void iframeRef.current?.requestFullscreen?.().catch(() => undefined); }}
        onAddFile={lang => {
          const base = { html: "index.html", css: "styles.css", js: "script.js" }[lang];
          updateProject(p => ({ ...p, files: [...p.files, { id: crypto.randomUUID(), name: p.files.some(f => f.name === base) ? `new-${base}` : base, lang, content: "" }] }));
        }} /> : <DockableWorkbench
        key={activeProject.id}
        id="code-studio"
        layoutStorageKey={`lycium.code-studio.workbench.v1:${activeProject.id}`}
        definitions={CODE_STUDIO_PANEL_DEFINITIONS}
        presets={CODE_STUDIO_WORKBENCH_PRESETS}
        defaultPresetId={DEFAULT_CODE_STUDIO_WORKBENCH_PRESET}
        popoutUrl={browserPathForRoute("/popout.html")}
        renderPanel={renderWorkbenchPanel}
        onActivePanelChange={handleActiveWorkbenchPanelChange}
        activityItems={[
          { type: "explorer", label: "Files", icon: <Folder size={15} /> },
          { type: "search", label: "Search", icon: <Search size={15} /> },
          { type: "dependencies", label: "Packages", icon: <FolderDown size={15} /> },
          { type: "history", label: "History", icon: <History size={15} /> },
          { type: "git", label: "Git", icon: <FileCode2 size={15} /> },
          { type: "tests", label: "Tests", icon: <Bug size={15} /> },
          { type: "python", label: "Python", icon: <Command size={15} /> },
          { type: "terminal", label: "Terminal", icon: <Square size={15} /> },
        ]}
      />}

      <footer className="cp-statusbar">
        <span>Local project · {!autoSave && JSON.stringify(knownProjectsRef.current.get(activeProject.id)) !== JSON.stringify(activeProject) ? "Unsaved changes" : saveState === "saving" ? "Saving…" : saveState === "error" ? "Save failed" : "Saved"}{formatStatus ? ` · ${formatStatus}` : ""}{errorCount > 0 ? ` · ${errorCount} error(s)` : ""}</span>
        {undoProject && <button type="button" className="cp-undo-action" onClick={undoLastDelete}>Undo file change</button>}
        <span>Ln {cursor.ln}, Col {cursor.col} · Spaces: 2 · UTF-8 · {activeFile.lang.toUpperCase()}</span>
      </footer>
    </div>
  );
}
