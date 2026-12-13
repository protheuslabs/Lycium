"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlignLeft, Bug, Command, Copy, Download, ExternalLink, FileCode2, FileJson, FileText, Folder, FolderDown, History, Maximize2, Minimize2, Monitor, MoreHorizontal, PanelLeft, Pencil, Play, Plus, RefreshCw, Search, Settings, Share2, Smartphone, Square, Tablet, Trash2, Upload } from "lucide-react";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { deleteProjectSnapshots, loadProjectSnapshots, loadSandboxProjects, saveProjectSnapshot, saveSandboxProjects, type SandboxSnapshot } from "./codePlaygroundStorage";
import "./codePlayground.css";
import { CodeStudioEditor } from "./CodeStudioEditor";
import { CodeStudioDiffReview } from "./CodeStudioDiffReview";
import { CODE_STUDIO_CAPABILITIES, MAX_PREVIEW_RUNTIME_MS, MAX_PREVIEW_SOURCE_BYTES } from "./codeStudioCapabilities";
import { analyzeProjectImports, type ProjectLanguageDiagnostic } from "./codeStudioLanguageIntelligence";
import { analyzeCodeStudioProject, findCodeStudioDefinition } from "./codeStudioTypecheckClient";
import type { TypeScriptDiagnostic } from "./codeStudioTypeScriptService";
import { browserPathForRoute } from "../../utils/courseRouting";
import { publishArtifact } from "../../runtime/artifactHandoff";
import { buildCodeStudioLectureDemo } from "../../runtime/codeStudioLectureDemo";
import { compileSandboxProject } from "./codePlaygroundCompiler";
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
  if (!files.length && !folderPaths.length) folderPaths = [""];
  const entries = Object.fromEntries(files.map((file) => {
    const binary = file.content.match(/^data:[^;]+;base64,(.*)$/s);
    const bytes = binary ? Uint8Array.from(atob(binary[1]), (char) => char.charCodeAt(0)) : strToU8(file.content);
    return [file.name.replace(/^\/+/, ""), bytes];
  }));
  for (const folder of folderPaths) {
    const path = folder.replace(/^\/+|\/+$/g, "");
    if (path) entries[`${path}/`] = new Uint8Array();
    else if (!files.length && folderPaths.length === 1) entries[`${name.replace(/^\/+|\/+$/g, "")}/`] = new Uint8Array();
  }
  const blob = new Blob([zipSync(entries)], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${name.replace(/[^a-z0-9-_]+/gi, "-") || "sandbox"}.zip`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function CodePlaygroundUtility() {
  const [projects, setProjects] = useState<SandboxProject[]>(() => [makeProject("My Sandbox", "counter")]);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [saveState, setSaveState] = useState<"saving" | "saved" | "error">("saved");
  const [activeProjectId, setActiveProjectId] = useState<string>(() => projects[0].id);
  const [activeFileId, setActiveFileId] = useState("html");
  const [openFileIds, setOpenFileIds] = useState<string[]>(["html"]);
  const [splitEditorFileId, setSplitEditorFileId] = useState<string | null>(null);
  const [pendingShared, setPendingShared] = useState<SandboxProject | null>(null);
  const [showStartScreen, setShowStartScreen] = useState(false);
  const [readOnlySharePreview, setReadOnlySharePreview] = useState<{ srcDoc: string; blobUrls: string[]; name: string } | null>(null);
  const [undoProject, setUndoProject] = useState<SandboxProject | null>(null);
  const [tabConflict, setTabConflict] = useState<{ current: SandboxProject; incoming: SandboxProject | null } | null>(null);
  const [showExplorer, setShowExplorer] = useState(true);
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
  const [showProjectMenu, setShowProjectMenu] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [snapshots, setSnapshots] = useState<SandboxSnapshot[]>([]);
  const [compareSnapshotId, setCompareSnapshotId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showPackages, setShowPackages] = useState(true);
  const [mobilePane, setMobilePane] = useState<"editor" | "preview">("editor");
  const [autoRun, setAutoRun] = useState(true);
  const [clearOnRun, setClearOnRun] = useState(true);
  const [wordWrap, setWordWrap] = useState(true);
  const [fontSize, setFontSize] = useState(13);
  const [editorTheme, setEditorTheme] = useState<"dark" | "light">("dark");
  const [formatRequest, setFormatRequest] = useState(0);
  const [formatRequestFileId, setFormatRequestFileId] = useState<string | null>(null);
  const [formatStatus, setFormatStatus] = useState("");
  const [viewport, setViewport] = useState<"100%" | "768px" | "375px">("100%");
  const [previewDark, setPreviewDark] = useState(false);
  const [logs, setLogs] = useState<ConsoleEntry[]>([]);
  const [showProblems, setShowProblems] = useState(false);
  const [showNetwork, setShowNetwork] = useState(false);
  const [networkEntries, setNetworkEntries] = useState<{ method: string; url: string; status?: number; durationMs: number; contentType?: string; error?: string; time: string }[]>([]);
  const [inspectionMode, setInspectionMode] = useState(false);
  const [inspectionResult, setInspectionResult] = useState<Record<string, unknown> | null>(null);
  const [showCapabilities, setShowCapabilities] = useState(false);
  const [lectureDemoStatus, setLectureDemoStatus] = useState("");
  const [pendingReview, setPendingReview] = useState<{ projectId: string; changes: { path: string; before: string; after: string }[] } | null>(null);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [syntaxDiagnostics, setSyntaxDiagnostics] = useState<{ fileId: string; fileName: string; line: number; message: string }[]>([]);
  const [projectDiagnostics, setProjectDiagnostics] = useState<ProjectLanguageDiagnostic[]>([]);
  const [typeDiagnostics, setTypeDiagnostics] = useState<TypeScriptDiagnostic[]>([]);
  const [languageServiceError, setLanguageServiceError] = useState("");
  const [logFilter, setLogFilter] = useState<"all" | "error" | "log">("all");
  const [replInput, setReplInput] = useState("");
  const [replHistory, setReplHistory] = useState<string[]>([]);
  const [replIdx, setReplIdx] = useState(-1);
  const [consoleCollapsed, setConsoleCollapsed] = useState(false);
  const [consoleHeight, setConsoleHeight] = useState(140);
  const [draggingConsole, setDraggingConsole] = useState(false);
  const [previewFullscreen, setPreviewFullscreen] = useState(false);
  const [runKey, setRunKey] = useState(0);
  const [runProject, setRunProject] = useState<SandboxProject | null>(() => projects[0]);
  const [previewStopped, setPreviewStopped] = useState(false);
  const [srcDoc, setSrcDoc] = useState("about:blank");
  const [blobUrls, setBlobUrls] = useState<string[]>([]);
  const [previewPath, setPreviewPath] = useState("/");
  const [shared, setShared] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [creatingFile, setCreatingFile] = useState(false);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [newFileName, setNewFileName] = useState("");
  const [newFolderName, setNewFolderName] = useState("");
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
  const [addingPkg, setAddingPkg] = useState(false);
  const [newPkgName, setNewPkgName] = useState("");
  const [editorPct, setEditorPct] = useState(50);
  const [dragging, setDragging] = useState(false);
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
  const workspaceRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const consoleEndRef = useRef<HTMLDivElement>(null);
  const runtimeLimitRef = useRef<number | null>(null);
  const inspectionRequestsRef = useRef(new Map<string, (result: Record<string, unknown>) => void>());
  const agentRuntimeRef = useRef({ activeProjectId, logs, networkEntries });
  projectsRef.current = projects;
  agentRuntimeRef.current = { activeProjectId, logs, networkEntries };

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
    window.lyciumCodeStudio = api;
    return () => { if (window.lyciumCodeStudio === api) delete window.lyciumCodeStudio; };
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
          setActiveProjectId(saved[0].id);
          setActiveFileId(saved[0].files[0]?.id ?? "html");
          setRunProject(saved[0]);
        }
      } catch {
        setSaveState("error");
      }
      const hash = window.location.hash;
      if (hash.startsWith("#code=")) {
        const decoded = JSON.parse(decodeURIComponent(atob(hash.slice(6))));
        if (Array.isArray(decoded) && decoded.length > 0) {
          setPendingShared({ id: crypto.randomUUID(), name: "Shared Sandbox", files: decoded, packages: [] });
        }
      }
      if (!hasSavedProjects && !hash.startsWith("#code=")) setShowStartScreen(true);
      setProjectsLoaded(true);
    })();
  }, []);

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
    if (!projectsLoaded || showStartScreen) return;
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
  }, [projects, projectsLoaded, showStartScreen]);

  useEffect(() => {
    if (!showHistory) return;
    void loadProjectSnapshots(activeProjectId).then(setSnapshots).catch(() => setSaveState("error"));
  }, [showHistory, activeProjectId]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== iframeRef.current?.contentWindow) return;
      if (e.data && e.data.source === "lycium-playground" && e.data.token === sessionToken && e.data.type === "navigation") {
        setPreviewPath(e.data.path || "/");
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
        const fileName = sourceMatch ? decodeURIComponent(sourceMatch[1]) : undefined;
        setLogs((prev) => [...prev.slice(-49), { level: e.data.level, text: e.data.text, line: e.data.line, fileName, time }]);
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

  useEffect(() => {
    consoleEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];
  const files = activeProject.files;
  const activeFile = files.find((f) => f.id === activeFileId) ?? files[0];
  const splitEditorFile = splitEditorFileId ? files.find((file) => file.id === splitEditorFileId) : undefined;

  useEffect(() => {
    const projectFiles = activeProject.files;
    setProjectDiagnostics(analyzeProjectImports(projectFiles));
    const hasCode = projectFiles.some((file) => /\.[cm]?[jt]sx?$/.test(file.name) && !file.content.startsWith("data:"));
    if (!hasCode) { setTypeDiagnostics([]); setLanguageServiceError(""); return; }
    let cancelled = false;
    const timeout = window.setTimeout(() => {
      void analyzeCodeStudioProject(projectFiles, browserPathForRoute("/code-studio/typescript-libs.json"))
        .then((diagnostics) => { if (!cancelled) { setTypeDiagnostics(diagnostics); setLanguageServiceError(""); } })
        .catch((error: unknown) => { if (!cancelled) setLanguageServiceError(error instanceof Error ? error.message : "Type checking could not start."); });
    }, 500);
    return () => { cancelled = true; window.clearTimeout(timeout); };
  }, [activeProject.files]);

  const updateProject = (updater: (p: SandboxProject) => SandboxProject) => {
    setProjects((prev) => prev.map((p) => (p.id === activeProject.id ? updater(p) : p)));
  };

  useEffect(() => {
    if (!autoRun || pendingShared) return;
    const t = setTimeout(() => {
      setRunProject(activeProject);
      setPreviewStopped(false);
      setRunKey((key) => key + 1);
    }, 400);
    return () => clearTimeout(t);
  }, [activeProject, autoRun, pendingShared]);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: MouseEvent) => {
      const rect = workspaceRef.current?.getBoundingClientRect();
      if (!rect) return;
      const explorerW = showExplorer ? 190 : 0;
      const available = rect.width - explorerW;
      if (available <= 0) return;
      const pct = ((e.clientX - rect.left - explorerW) / available) * 100;
      setEditorPct(Math.min(75, Math.max(25, pct)));
    };
    const onUp = () => setDragging(false);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [dragging, showExplorer]);

  useEffect(() => {
    if (!draggingConsole) return;
    const onMove = (e: MouseEvent) => {
      const rect = workspaceRef.current?.getBoundingClientRect();
      if (!rect) return;
      const h = rect.bottom - e.clientY;
      setConsoleHeight(Math.min(360, Math.max(64, h)));
    };
    const onUp = () => setDraggingConsole(false);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [draggingConsole]);

  const previewProject = runProject ?? activeProject;
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const sourceBytes = previewProject.files.reduce((total, file) => total + (file.content.startsWith("data:") ? Math.ceil(file.content.length * 0.75) : new Blob([file.content]).size), 0);
        if (sourceBytes > MAX_PREVIEW_SOURCE_BYTES) throw new Error("This preview exceeds the 2 MiB source limit. Remove or split files before running it.");
        const compiledProject = await compileSandboxProject(previewProject);
        const generated = buildSandboxedSrcDoc(compiledProject, sessionToken);
        if (cancelled) { generated.blobUrls.forEach((url) => URL.revokeObjectURL(url)); return; }
        setSrcDoc(generated.srcDoc);
        setBlobUrls(generated.blobUrls);
        setNetworkEntries([]);
        setInspectionResult(null);
      } catch (error) {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : "Could not compile this project for the browser preview.";
        const location = message.match(/(?:^|\n)([^:\n]+\.(?:tsx?|jsx)):(\d+):/);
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
  }, [previewProject, sessionToken]);

  useEffect(() => {
    if (previewStopped || !srcDoc || srcDoc === "about:blank") return;
    runtimeLimitRef.current = window.setTimeout(() => {
      setPreviewStopped(true);
      setLogs((previous) => [...previous.slice(-49), { level: "warn", text: "Preview stopped after its two-minute execution window.", time: new Date().toLocaleTimeString([], { hour12: false }) }]);
    }, MAX_PREVIEW_RUNTIME_MS);
    return () => { if (runtimeLimitRef.current !== null) window.clearTimeout(runtimeLimitRef.current); };
  }, [runKey, srcDoc, previewStopped]);

  useEffect(() => {
    return () => {
      blobUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [blobUrls]);

  useEffect(() => () => { readOnlySharePreview?.blobUrls.forEach((url) => URL.revokeObjectURL(url)); }, [readOnlySharePreview]);

  const openFile = (id: string) => {
    setOpenFileIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setActiveFileId(id);
  };

  const closeTab = (id: string) => {
    const next = openFileIds.filter((x) => x !== id);
    setOpenFileIds(next);
    if (activeFileId === id && next.length > 0) {
      setActiveFileId(next[next.length - 1]);
    }
  };
  const triggerRun = () => {
    if (clearOnRun) setLogs([]);
    setRunProject(activeProject);
    setPreviewStopped(false);
    setRunKey((k) => k + 1);
    setPreviewPath("/");
  };
  const createStarterProject = (preset: string) => {
    const project = preset === "blank" ? { ...makeProject("Untitled Project"), files: [{ id: crypto.randomUUID(), name: "index.html", lang: "html" as const, content: "" }] } : makeProject("Untitled Project", preset);
    setProjects((current) => current.length === 1 && current[0].name === "My Sandbox" ? [project] : [...current, project]);
    setActiveProjectId(project.id);
    setActiveFileId(project.files[0]?.id ?? "");
    setOpenFileIds(project.files[0] ? [project.files[0].id] : []);
    setRunProject(project);
    setPreviewStopped(false);
    setShowStartScreen(false);
  };
  const loadProjectTemplate = (presetKey: string) => {
    const template = PRESETS[presetKey];
    if (!template) return;
    const nextProject = { ...makeProject(activeProject.name, presetKey), id: activeProject.id };
    updateProject(() => nextProject);
    setActiveFileId(nextProject.files[0]?.id ?? "");
    setOpenFileIds(nextProject.files[0] ? [nextProject.files[0].id] : []);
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
    setOpenFileIds(undoProject.files[0] ? [undoProject.files[0].id] : []);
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
      setOpenFileIds(restored.files[0] ? [restored.files[0].id] : []);
      setRunProject(restored);
      setPreviewStopped(false);
      setRunKey((key) => key + 1);
      setShowHistory(false);
    }).catch(() => setSaveState("error"));
  };

  const commitNewFile = () => {
    const trimmed = newFileName.trim();
    if (trimmed) {
      const name = trimmed.includes(".") ? trimmed : `${trimmed}.js`;
      const id = `${Date.now()}-${name}`;
      const parts = name.split("/");
      const folder = parts.length > 1 ? parts.slice(0, -1).join("/") : null;
      const folderPaths = folder ? parts.slice(0, -1).map((_, index) => parts.slice(0, index + 1).join("/")) : [];
      updateProject((proj) => ({
        ...proj,
        folders: folder ? [...new Set([...(proj.folders ?? []), ...folderPaths])] : proj.folders,
        files: [...proj.files, { id, name, lang: inferLang(name), content: "" }],
      }));
      setActiveFileId(id);
    }
    setCreatingFile(false);
    setNewFileName("");
  };

  const commitNewFolder = () => {
    const folder = newFolderName.trim().replace(/^\/+|\/+$/g, "");
    if (folder && !(activeProject.folders ?? []).includes(folder)) {
      const segments = folder.split("/");
      const folderPaths = segments.map((_, index) => segments.slice(0, index + 1).join("/"));
      updateProject((proj) => ({ ...proj, folders: [...new Set([...(proj.folders ?? []), ...folderPaths])] }));
    }
    setCreatingFolder(false);
    setNewFolderName("");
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
    setOpenFileIds((current) => current.filter((id) => !removedIds.has(id)));
    if (removedIds.has(activeFileId)) {
      setActiveFileId(nextFiles.find((file) => file.lang === "html")?.id ?? nextFiles[0].id);
    }
  };

  const duplicateFolder = (folder: string) => {
    const parent = folder.includes("/") ? folder.slice(0, folder.lastIndexOf("/")) : "";
    const leaf = folder.split("/").at(-1) ?? folder;
    const base = parent ? `${parent}/` : "";
    const existingFolders = activeProject.folders ?? [];
    let suffix = 2;
    let destination = `${base}${leaf} copy`;
    while (existingFolders.includes(destination) || files.some((file) => file.name === destination)) destination = `${base}${leaf} copy ${suffix++}`;
    const copiedFolders = existingFolders.filter((path) => path === folder || path.startsWith(`${folder}/`)).map((path) => `${destination}${path.slice(folder.length)}`);
    const copiedFiles = files.filter((file) => file.name.startsWith(`${folder}/`)).map((file) => ({ ...file, id: crypto.randomUUID(), name: `${destination}${file.name.slice(folder.length)}` }));
    setUndoProject(structuredClone(activeProject));
    updateProject((project) => ({ ...project, folders: [...new Set([...(project.folders ?? []), destination, ...copiedFolders])], files: [...project.files, ...copiedFiles] }));
  };

  const moveFileToFolder = (fileId: string, folder: string) => {
    const file = files.find((candidate) => candidate.id === fileId);
    if (!file) return;
    const leaf = file.name.split("/").at(-1) ?? file.name;
    const nextName = folder ? `${folder}/${leaf}` : leaf;
    if (nextName === file.name) return;
    if (files.some((candidate) => candidate.name === nextName)) {
      window.alert(`A file named "${nextName}" already exists.`);
      return;
    }
    const folderSegments = folder.split("/").filter(Boolean);
    const folders = folderSegments.map((_, index) => folderSegments.slice(0, index + 1).join("/"));
    setUndoProject(structuredClone(activeProject));
    updateProject((project) => ({ ...project, entryFile: project.entryFile === file.name ? nextName : project.entryFile, folders: [...new Set([...(project.folders ?? []), ...folders])], files: project.files.map((candidate) => candidate.id === file.id ? { ...candidate, name: nextName } : candidate) }));
  };

  const moveFolderToFolder = (source: string, destinationParent: string) => {
    if (source === destinationParent || destinationParent.startsWith(`${source}/`)) return;
    const leaf = source.split("/").at(-1) ?? source;
    const destination = destinationParent ? `${destinationParent}/${leaf}` : leaf;
    if (destination === source) return;
    const existingFolders = activeProject.folders ?? [];
    if (existingFolders.some((folder) => folder === destination || folder.startsWith(`${destination}/`)) || files.some((file) => file.name === destination)) {
      window.alert(`A file or folder named "${destination}" already exists.`);
      return;
    }
    setUndoProject(structuredClone(activeProject));
    updateProject((project) => ({
      ...project,
      entryFile: project.entryFile?.startsWith(`${source}/`) ? `${destination}${project.entryFile.slice(source.length)}` : project.entryFile,
      folders: (project.folders ?? []).map((folder) => folder === source || folder.startsWith(`${source}/`) ? `${destination}${folder.slice(source.length)}` : folder),
      files: project.files.map((file) => file.name.startsWith(`${source}/`) ? { ...file, name: `${destination}${file.name.slice(source.length)}` } : file),
    }));
  };

  const commitNewPkg = () => {
    const pkg = newPkgName.trim();
    if (pkg && !activeProject.packages.includes(pkg)) {
      updateProject((proj) => ({ ...proj, packages: [...proj.packages, pkg] }));
    }
    setAddingPkg(false);
    setNewPkgName("");
  };

  const visibleLogs = logs.filter((l) => logFilter === "all" || l.level === logFilter);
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
    setMobilePane("editor");
  };
  const openSyntaxLocation = (diagnostic: (typeof syntaxDiagnostics)[number]) => {
    const file = files.find((candidate) => candidate.id === diagnostic.fileId);
    if (!file) return;
    const lines = file.content.split("\n");
    const from = lines.slice(0, Math.max(0, diagnostic.line - 1)).reduce((offset, line) => offset + line.length + 1, 0);
    openFile(file.id);
    setSearchSelection({ from, to: from + (lines[diagnostic.line - 1]?.length ?? 0), id: Date.now() });
    setMobilePane("editor");
  };
  const openTypeScriptSymbol = (fileName: string, offset: number) => {
    void findCodeStudioDefinition(activeProject.files, fileName, offset, browserPathForRoute("/code-studio/typescript-libs.json"))
      .then((definition) => {
        if (!definition) return;
        const target = activeProject.files.find((file) => file.id === definition.fileId);
        if (!target) return;
        const from = target.content.split("\n").slice(0, definition.line - 1).reduce((sum, line) => sum + line.length + 1, 0) + definition.column - 1;
        openFile(target.id);
        setSearchSelection({ from, to: Math.min(target.content.length, from + 1), id: Date.now() });
        setMobilePane("editor");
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

  const quickOpenItems = quickOpenMode === "files"
    ? files.filter((file) => file.name.toLowerCase().includes(quickOpenQuery.trim().toLowerCase())).slice(0, 30).map((file) => ({ id: file.id, label: file.name, detail: "File", run: () => openFile(file.id) }))
    : [
      { id: "run", label: "Run Preview", detail: "Execute the current project", run: triggerRun },
      { id: "format", label: "Format File", detail: "Format the current file (Ctrl/Cmd+Shift+F)", run: requestFormat },
      { id: "stop", label: "Stop Preview", detail: "Stop the current preview", run: () => setPreviewStopped(true) },
      { id: "explorer", label: "Toggle Explorer", detail: "Show or hide project files", run: () => setShowExplorer((visible) => !visible) },
      { id: "autorun", label: `${autoRun ? "Disable" : "Enable"} Auto-run`, detail: "Control preview updates after edits", run: () => setAutoRun((enabled) => !enabled) },
      { id: "settings", label: "Toggle Editor Settings", detail: "Open editor options", run: () => setShowSettings((visible) => !visible) },
      { id: "search", label: "Search Project Files", detail: "Find or replace across the project", run: () => { setShowExplorer(true); setShowSearch(true); } },
      { id: "new-file", label: "Create File", detail: "Add a file to the project", run: () => { setShowExplorer(true); setCreatingFile(true); setNewFileName(""); } },
      { id: "new-folder", label: "Create Folder", detail: "Add a nested folder", run: () => { setShowExplorer(true); setCreatingFolder(true); setNewFolderName(""); } },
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
      setOpenFileIds((current) => [...new Set([...current, firstId])]);
    }
  };

  const importArchive = async (archive: File | undefined) => {
    if (!archive) return;
    const entries = unzipSync(new Uint8Array(await archive.arrayBuffer()));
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
      setOpenFileIds((current) => [...new Set([...current, targetId])]);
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
    setUndoProject(structuredClone(activeProject));
    updateProject((project) => ({
      ...project,
      entryFile: project.entryFile === file.name ? path : project.entryFile,
      files: project.files.map((candidate) => candidate.id === file.id ? { ...candidate, name: path, lang: inferLang(path) } : candidate),
    }));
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
    setUndoProject(structuredClone(activeProject));
    updateProject((project) => ({
      ...project,
      entryFile: project.entryFile?.startsWith(`${folder}/`) ? `${nextPath}${project.entryFile.slice(folder.length)}` : project.entryFile,
      folders: (project.folders ?? []).map((candidate) => candidate === folder || candidate.startsWith(`${folder}/`) ? `${nextPath}${candidate.slice(folder.length)}` : candidate),
      files: project.files.map((file) => file.name.startsWith(`${folder}/`) ? { ...file, name: `${nextPath}${file.name.slice(folder.length)}` } : file),
    }));
  };
  const renderFolder = (folder: string, depth = 0): React.ReactNode => {
    const isCollapsed = Boolean(collapsedFolders[folder]);
    return <React.Fragment key={folder}>
      <div className={`cp-folder-row${dragOverFolder === folder ? " is-drop-target" : ""}`} style={{ paddingLeft: `${depth * 12}px` }}>
        <button type="button" draggable onDragStart={(event) => { event.dataTransfer.setData("application/x-lycium-folder", folder); event.dataTransfer.effectAllowed = "move"; }} onDragOver={(event) => { event.preventDefault(); event.stopPropagation(); setDragOverFolder(folder); }} onDragLeave={() => setDragOverFolder(null)} onDrop={(event) => { event.preventDefault(); event.stopPropagation(); setDragOverFolder(null); const fileId = event.dataTransfer.getData("application/x-lycium-file"); const sourceFolder = event.dataTransfer.getData("application/x-lycium-folder"); if (fileId) moveFileToFolder(fileId, folder); else if (sourceFolder) moveFolderToFolder(sourceFolder, folder); }} onDoubleClick={() => renameFolder(folder)} onClick={() => setCollapsedFolders((current) => ({ ...current, [folder]: !current[folder] }))} className="cp-file-btn cp-folder-button" aria-expanded={!isCollapsed} title="Drag to move, double-click to rename">
          <span className="cp-folder-chevron">{isCollapsed ? "▸" : "▾"}</span><Folder aria-hidden="true" size={14} /><span>{folder.split("/").at(-1)}</span>
        </button>
        <button type="button" className="cp-folder-download" title={`Rename ${folder}`} aria-label={`Rename ${folder}`} onClick={() => renameFolder(folder)}><Pencil size={12} /></button>
        <button type="button" className="cp-folder-download" title={`Duplicate ${folder}`} aria-label={`Duplicate ${folder}`} onClick={() => duplicateFolder(folder)}><Copy size={12} /></button>
        <button type="button" className="cp-folder-download" title={`Delete ${folder}`} aria-label={`Delete ${folder}`} onClick={() => removeFolder(folder)}><Trash2 size={12} /></button>
        <button type="button" className="cp-folder-download" title={`Download ${folder} folder`} aria-label={`Download ${folder} folder`} onClick={() => {
          const folderFiles = files.filter((file) => file.name.startsWith(`${folder}/`)).map((file) => ({ ...file, name: file.name.slice(folder.length + 1) }));
          const folderPaths = (activeProject.folders ?? []).filter((path) => path.startsWith(`${folder}/`)).map((path) => path.slice(folder.length + 1));
          downloadArchive(folder, folderFiles, folderPaths);
        }}><FolderDown size={13} /></button>
      </div>
      {!isCollapsed && <>
        {folderChildren(folder).map((child) => renderFolder(child, depth + 1))}
        {directFolderFiles(folder).map((file) => <div key={file.id} className="cp-file-row cp-file-row-nested" style={{ paddingLeft: `${(depth + 1) * 12}px` }}>
          <button type="button" draggable onDragStart={(event) => { event.dataTransfer.setData("application/x-lycium-file", file.id); event.dataTransfer.effectAllowed = "move"; }} onClick={() => openFile(file.id)} onDoubleClick={() => renameFile(file)} className={`cp-file-btn ${activeFile.id === file.id ? "is-active" : ""}`} title="Drag to move, double-click to rename">
            <FileIcon name={file.name} /><span>{file.name.split("/").at(-1)}</span>
          </button>
          <button type="button" onClick={() => duplicateFile(file)} className="cp-file-remove" aria-label={`Duplicate ${file.name}`} title={`Duplicate ${file.name}`}><Copy size={12} /></button>
          {files.length > 1 && <button type="button" onClick={() => removeFile(file.id)} className="cp-file-remove" aria-label={`Delete ${file.name}`}>×</button>}
          <button type="button" onClick={() => downloadFile(file)} className="cp-file-remove" aria-label={`Download ${file.name}`} title={`Download ${file.name}`}><Download size={13} /></button>
        </div>)}
      </>}
    </React.Fragment>;
  };

  const renderEditor = (file: SandboxProject["files"][number], pane: "primary" | "split") => file.content.startsWith("data:") ? (() => {
    const mime = file.content.match(/^data:([^;,]+)/)?.[1] ?? mimeTypeForFile(file.name);
    return <div className="cp-asset-preview">
      {mime.startsWith("image/") ? <img src={file.content} alt={file.name} /> : mime.startsWith("audio/") ? <audio controls src={file.content} /> : mime.startsWith("video/") ? <video controls src={file.content} /> : mime === "application/pdf" ? <iframe title={`Preview ${file.name}`} src={file.content} /> : <div><FileIcon name={file.name} /><p>Preview is unavailable for this file type.</p></div>}
      <button type="button" className="cp-btn" onClick={() => downloadFile(file)}><Download size={13} />Download {file.name.split("/").at(-1)}</button>
    </div>;
  })() : <CodeStudioEditor
    fileId={file.id}
    name={file.name}
    value={file.content}
    fontSize={fontSize}
    wordWrap={wordWrap}
    editorTheme={editorTheme}
    selection={pane === "primary" && searchSelection && file.id === activeFileId ? searchSelection : undefined}
    formatRequest={pane === "primary" && file.id === formatRequestFileId ? formatRequest : 0}
    onChange={(value) => updateProject((project) => ({ ...project, files: project.files.map((item) => item.id === file.id ? { ...item, content: value } : item) }))}
    onCursor={pane === "primary" ? (ln, col) => setCursor({ ln, col }) : () => undefined}
    onRun={triggerRun}
    onFormatRequest={pane === "primary" ? requestFormat : () => undefined}
    onFormatStatus={pane === "primary" ? (message) => { setFormatStatus(message); if (!message.startsWith("Formatting")) setFormatRequestFileId(null); } : () => undefined}
    onDiagnostics={pane === "primary" ? (items) => setSyntaxDiagnostics(items.map((item) => ({ ...item, fileId: file.id, fileName: file.name }))) : () => undefined}
    onOpenFile={(path) => { const target = files.find((candidate) => candidate.name === path); if (!target) return false; openFile(target.id); return true; }}
    onOpenSymbol={(position) => openTypeScriptSymbol(file.name, position)}
  />;

  return (
    <div className="cp-ide">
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
          <div>{Object.entries(PRESETS).map(([key, preset]) => <button type="button" key={key} onClick={() => createStarterProject(key)}><FileCode2 size={18} /><strong>{preset.label}</strong><small>{preset.description ?? "HTML · CSS · JavaScript"}</small></button>)}
            <button type="button" onClick={() => createStarterProject("blank")}><Plus size={18} /><strong>Blank project</strong><small>Start with an empty HTML file</small></button>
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

      <div className="cp-toolbar">
        <div className="cp-toolbar-group">
          <button type="button" onClick={() => setShowExplorer((s) => !s)} className={`cp-icon-btn ${showExplorer ? "is-active" : ""}`} title="Toggle Explorer" aria-label="Toggle Explorer">
            <PanelLeft size={15} />
          </button>
          <select value={activeProject.id} onChange={(e) => { setActiveProjectId(e.target.value); const np = projects.find((p) => p.id === e.target.value); if (np?.files[0]) setActiveFileId(np.files[0].id); }} className="cp-select" aria-label="Select project">
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button type="button" onClick={() => { const name = window.prompt("New project name:", `Project ${projects.length + 1}`); if (!name?.trim()) return; const proj = makeProject(name.trim(), "counter"); setProjects((p) => [...p, proj]); setActiveProjectId(proj.id); setActiveFileId(proj.files[0].id); }} className="cp-icon-btn" title="New Project" aria-label="New Project">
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
          <button type="button" onClick={() => setShowSettings((s) => !s)} className={`cp-icon-btn ${showSettings ? "is-active" : ""}`} title="Editor Settings" aria-label="Editor Settings">
            <Settings size={15} />
          </button>
          <button type="button" onClick={() => setShowProblems((visible) => !visible)} className={`cp-icon-btn ${showProblems ? "is-active" : ""}`} title="Problems" aria-label="Toggle Problems panel"><Bug size={15} /></button>
          <button type="button" onClick={() => { void window.lyciumCodeStudio?.createLectureDemo().catch((error: unknown) => setLectureDemoStatus(error instanceof Error ? error.message : "Could not create a lecture demo.")); }} className="cp-btn" title="Save project versions as a Slideshow-ready interactive code demonstration">Lecture demo</button>
          <button type="button" onClick={() => setShowCapabilities((visible) => !visible)} className={`cp-btn ${showCapabilities ? "cp-btn-active" : ""}`} title="Show the supported language, runtime, and security manifest">Runtime</button>
          <button type="button" onClick={requestFormat} className="cp-icon-btn" title={formatStatus || "Format current file (Ctrl/Cmd+Shift+F)"} aria-label="Format current file" disabled={!activeFile || activeFile.content.startsWith("data:")}>
            <AlignLeft size={15} />
          </button>
          <button type="button" onClick={() => { setQuickOpenMode("commands"); setQuickOpenQuery(""); setQuickOpenIndex(0); setQuickOpen(true); }} className="cp-icon-btn" title="Command Palette (Ctrl/Cmd+Shift+P)" aria-label="Open command palette"><Command size={15} /></button>
          <button type="button" onClick={async () => { const enc = btoa(encodeURIComponent(JSON.stringify(files))); await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}#code=${enc}`); setShared(true); setTimeout(() => setShared(false), 1500); }} className="cp-btn" style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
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
            <label className="cp-autorun"><input type="checkbox" checked={Boolean(activeProject.tailwind)} onChange={(e) => updateProject((p) => ({ ...p, tailwind: e.target.checked }))} />Tailwind CSS</label>
            <button type="button" onClick={() => { const copy = { ...activeProject, id: crypto.randomUUID(), name: `${activeProject.name} (Copy)`, files: activeProject.files.map((f) => ({ ...f })) }; setProjects((p) => [...p, copy]); setActiveProjectId(copy.id); setShowProjectMenu(false); }} className="cp-btn">Duplicate</button>
            <button type="button" onClick={() => downloadArchive(activeProject.name, files, activeProject.folders ?? [])} className="cp-btn" disabled={!files.length}>Download Project ZIP</button>
            <button type="button" onClick={() => setShowHistory((visible) => !visible)} className="cp-btn"><History size={13} />Versions ({snapshots.length})</button>
            <button type="button" onClick={() => { void saveSnapshot().catch(() => setSaveState("error")); }} className="cp-btn">Save Snapshot</button>
            {projects.length > 1 && <button type="button" onClick={() => { if (!window.confirm(`Delete "${activeProject.name}"?`)) return; const deletedProjectId = activeProject.id; const next = projects.filter((p) => p.id !== deletedProjectId); setProjects(next); setActiveProjectId(next[0].id); setActiveFileId(next[0].files[0]?.id ?? ""); setRunProject(next[0]); setShowProjectMenu(false); void deleteProjectSnapshots(deletedProjectId).catch(() => setSaveState("error")); }} className="cp-btn">Delete</button>}
          </div>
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

      {showSettings && (
        <div className="cp-toolbar" style={{ background: "#121212", padding: "6px 12px" }}>
          <div className="cp-toolbar-group">
            <label className="cp-autorun"><input type="checkbox" checked={autoRun} onChange={(e) => setAutoRun(e.target.checked)} />Auto-run</label>
            <label className="cp-autorun"><input type="checkbox" checked={wordWrap} onChange={(e) => setWordWrap(e.target.checked)} />Word Wrap</label>
            <label className="cp-autorun">Theme:<select value={editorTheme} onChange={(event) => setEditorTheme(event.target.value as "dark" | "light")} className="cp-select"><option value="dark">Dark</option><option value="light">Light</option></select></label>
            <label className="cp-autorun">Font:<select value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="cp-select">{[12, 13, 14, 16].map((sz) => <option key={sz} value={sz}>{sz}px</option>)}</select></label>
            <label className="cp-autorun">Entry file:<select value={activeProject.entryFile ?? activeProject.files.find((file) => file.lang === "js")?.name ?? ""} onChange={(event) => updateProject((project) => ({ ...project, entryFile: event.target.value || undefined }))} className="cp-select" disabled={!activeProject.files.some((file) => file.lang === "js")}>{activeProject.files.filter((file) => file.lang === "js" && !file.content.startsWith("data:")).map((file) => <option key={file.id} value={file.name}>{file.name}</option>)}</select></label>
          </div>
          <button type="button" onClick={() => setShowSettings(false)} className="cp-btn">Close</button>
        </div>
      )}

      {showCapabilities && <section className="cp-capability-panel" aria-label="Runtime capabilities">
        <header><strong>Runtime capabilities</strong><button type="button" className="cp-btn" onClick={() => setShowCapabilities(false)}>Close</button></header>
        <div><p><b>Runtime</b><span>{CODE_STUDIO_CAPABILITIES.runtime}</span></p><p><b>Browser runtime</b><span>{CODE_STUDIO_CAPABILITIES.languages.browserRuntime.join(" · ")}</span></p><p><b>Transformed</b><span>{CODE_STUDIO_CAPABILITIES.languages.transformed.join(" · ")}</span></p><p><b>Editor only</b><span>{CODE_STUDIO_CAPABILITIES.languages.editorOnly.join(" · ")}</span></p><p><b>Frameworks</b><span>{CODE_STUDIO_CAPABILITIES.frameworks.join(" · ")}</span></p><p><b>Compilation</b><span>{CODE_STUDIO_CAPABILITIES.compilation}</span></p><p><b>Project intelligence</b><span>{CODE_STUDIO_CAPABILITIES.projectIntelligence}</span></p><p><b>Agent interface</b><span>{CODE_STUDIO_CAPABILITIES.agentInterface}</span></p><p><b>Browser APIs</b><span>{CODE_STUDIO_CAPABILITIES.browserApis.join(" · ")}</span></p><p><b>Security</b><span>{CODE_STUDIO_CAPABILITIES.security}</span></p><p><b>Limits</b><span>{CODE_STUDIO_CAPABILITIES.limitations.join(" · ")}</span></p></div>
      </section>}

      {lectureDemoStatus && <div className="cp-status-toast" role="status"><span>{lectureDemoStatus}</span><button type="button" onClick={() => setLectureDemoStatus("")} aria-label="Dismiss status">×</button></div>}

      {pendingReview && <section className="cp-agent-review" aria-label="Review agent changes">
        <header><strong>Review proposed changes ({pendingReview.changes.length})</strong><button type="button" className="cp-btn" onClick={() => setPendingReview(null)}>Reject all</button></header>
        <nav>{pendingReview.changes.map((change, index) => <button type="button" key={change.path} className={`cp-btn ${reviewIndex === index ? "cp-btn-active" : ""}`} onClick={() => setReviewIndex(index)}>{change.path}</button>)}</nav>
        {pendingReview.changes[reviewIndex] && <><CodeStudioDiffReview before={pendingReview.changes[reviewIndex].before} after={pendingReview.changes[reviewIndex].after} /><footer><button type="button" className="cp-btn" onClick={() => { const next = pendingReview.changes.filter((_, index) => index !== reviewIndex); setReviewIndex(Math.min(reviewIndex, Math.max(0, next.length - 1))); setPendingReview(next.length ? { ...pendingReview, changes: next } : null); }}>Reject file</button><button type="button" className="cp-btn cp-btn-primary" onClick={() => {
          const proposal = pendingReview.changes[reviewIndex];
          const project = projectsRef.current.find((item) => item.id === pendingReview.projectId);
          const current = project?.files.find((file) => file.name === proposal.path)?.content ?? "";
          if (!project || current !== proposal.before) { window.alert("This file changed after the proposal was created. Ask the agent to review the latest version."); return; }
          setProjects((previous) => previous.map((item) => item.id !== pendingReview.projectId ? item : { ...item, files: item.files.some((file) => file.name === proposal.path) ? item.files.map((file) => file.name === proposal.path ? { ...file, content: proposal.after } : file) : [...item.files, { id: crypto.randomUUID(), name: proposal.path, lang: inferLang(proposal.path), content: proposal.after }] }));
          const nextChanges = pendingReview.changes.filter((_, index) => index !== reviewIndex);
          setReviewIndex(Math.min(reviewIndex, Math.max(0, nextChanges.length - 1)));
          setPendingReview(nextChanges.length ? { ...pendingReview, changes: nextChanges } : null);
        }}>Accept file</button></footer></>}
      </section>}

      {showProblems && <section className="cp-problems-panel" aria-label="Problems">
        <header><strong>Problems</strong><span>{syntaxDiagnostics.length + projectDiagnostics.length + typeDiagnostics.length + logs.filter((entry) => entry.level === "error").length} issue(s)</span><button type="button" className="cp-btn" onClick={() => setShowProblems(false)}>Close</button></header>
        <div>{syntaxDiagnostics.map((diagnostic, index) => <button type="button" key={`syntax-${diagnostic.fileId}-${diagnostic.line}-${index}`} onClick={() => openSyntaxLocation(diagnostic)}><span>Syntax</span><code>{diagnostic.fileName}:{diagnostic.line}</code><small>{diagnostic.message}</small></button>)}
          {projectDiagnostics.map((diagnostic, index) => <button type="button" key={`project-${diagnostic.fileId}-${diagnostic.line}-${index}`} onClick={() => openSyntaxLocation(diagnostic)}><span>Module</span><code>{diagnostic.fileName}:{diagnostic.line}</code><small>{diagnostic.message}</small></button>)}
          {typeDiagnostics.map((diagnostic, index) => <button type="button" key={`type-${diagnostic.fileId}-${diagnostic.code}-${diagnostic.line}-${index}`} onClick={() => openSyntaxLocation(diagnostic)}><span>TypeScript {diagnostic.code}</span><code>{diagnostic.fileName}:{diagnostic.line}:{diagnostic.column}</code><small>{diagnostic.message}</small></button>)}
          {logs.filter((entry) => entry.level === "error").map((entry, index) => <button type="button" key={`runtime-${entry.time}-${index}`} onClick={() => openConsoleLocation(entry)}><span>Runtime</span><code>{entry.fileName ? `${entry.fileName}:${entry.line ?? "?"}` : "Preview"}</code><small>{entry.text}</small></button>)}
          {languageServiceError && <small role="status">TypeScript service: {languageServiceError}</small>}
          {!syntaxDiagnostics.length && !projectDiagnostics.length && !typeDiagnostics.length && !logs.some((entry) => entry.level === "error") && !languageServiceError && <small>No problems found.</small>}
        </div>
      </section>}

      <div className="cp-mobile-tabs">
        <button type="button" onClick={() => setMobilePane("editor")} className={`cp-btn ${mobilePane === "editor" ? "cp-btn-active" : ""}`}>Editor</button>
        <button type="button" onClick={() => setMobilePane("preview")} className={`cp-btn ${mobilePane === "preview" ? "cp-btn-active" : ""}`}>Preview &amp; Console</button>
      </div>

      <div ref={workspaceRef} className="cp-workspace" style={{ gridTemplateColumns: showExplorer ? `190px minmax(0, ${editorPct}fr) 4px minmax(0, ${100 - editorPct}fr)` : `minmax(0, ${editorPct}fr) 4px minmax(0, ${100 - editorPct}fr)`, userSelect: dragging ? "none" : undefined }}>
        {showExplorer && (
          <aside className="cp-explorer" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const fileId = event.dataTransfer.getData("application/x-lycium-file"); const sourceFolder = event.dataTransfer.getData("application/x-lycium-folder"); if (fileId) moveFileToFolder(fileId, ""); else if (sourceFolder) moveFolderToFolder(sourceFolder, ""); }}>
            <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "2px 4px 6px" }}>
              <span className="cp-explorer-title" style={{ padding: 0 }}>Explorer</span>
              <button type="button" onClick={() => setShowSearch((value) => !value)} className={`cp-icon-btn ${showSearch ? "is-active" : ""}`} title="Search files (Ctrl/Cmd+Shift+F)" aria-label="Search files"><Search size={13} /></button>
              <button type="button" onClick={() => setShowAddMenu((m) => !m)} className="cp-icon-btn" title="New File or Folder" style={{ padding: "2px" }}><Plus size={13} /></button>
              {showAddMenu && (
                <div style={{ position: "absolute", right: 4, top: "24px", zIndex: 20, background: "#1c1c1c", border: "1px solid #303030", borderRadius: "6px", padding: "4px", display: "flex", flexDirection: "column", minWidth: "110px", boxShadow: "0 8px 20px rgba(0,0,0,0.45)" }}>
                  <button type="button" onClick={() => { setShowAddMenu(false); setCreatingFile(true); setNewFileName(""); }} className="cp-file-btn" style={{ padding: "5px 8px" }}>New File</button>
                  <button type="button" onClick={() => { setShowAddMenu(false); setCreatingFolder(true); setNewFolderName(""); }} className="cp-file-btn" style={{ padding: "5px 8px" }}>New Folder</button>
                  <button type="button" onClick={() => { setShowAddMenu(false); fileUploadRef.current?.click(); }} className="cp-file-btn" style={{ padding: "5px 8px" }}><Upload size={13} />Upload Files</button>
                  <button type="button" onClick={() => { setShowAddMenu(false); folderUploadRef.current?.click(); }} className="cp-file-btn" style={{ padding: "5px 8px" }}><Folder size={13} />Upload Folder</button>
                  <button type="button" onClick={() => { setShowAddMenu(false); archiveUploadRef.current?.click(); }} className="cp-file-btn" style={{ padding: "5px 8px" }}><FolderDown size={13} />Import ZIP</button>
                </div>
              )}
            </div>
            {showSearch && <section className="cp-project-search" aria-label="Search project files">
              <input autoFocus type="search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search files…" aria-label="Search project files" />
              <div className="cp-search-options">
                <label><input type="checkbox" checked={searchCaseSensitive} onChange={(event) => setSearchCaseSensitive(event.target.checked)} />Match case</label>
                <label><input type="checkbox" checked={searchRegex} onChange={(event) => setSearchRegex(event.target.checked)} />Regex</label>
              </div>
              <div className="cp-search-replace"><input type="text" value={replaceQuery} onChange={(event) => setReplaceQuery(event.target.value)} placeholder="Replace with…" aria-label="Replace with" /><button type="button" disabled={!searchResults.length} onClick={replaceAllSearchResults}>Replace all</button></div>
              <div className="cp-project-search-results" role="list" aria-live="polite">
                {searchQuery.trim() && <small>{searchResults.length} {searchResults.length === 1 ? "match" : "matches"}</small>}
                {searchResults.slice(0, 100).map((result) => <button type="button" role="listitem" key={`${result.file.id}-${result.from}`} onClick={() => openSearchResult(result)}>
                  <strong>{result.file.name}:{result.line}</strong><span>{result.snippet}</span>
                </button>)}
                {searchQuery.trim() && searchResults.length === 0 && <small>No matches</small>}
              </div>
            </section>}
            <input ref={fileUploadRef} hidden type="file" multiple onChange={(event) => { void uploadFiles(event.currentTarget.files); event.currentTarget.value = ""; }} />
            <input ref={(node) => { folderUploadRef.current = node; node?.setAttribute("webkitdirectory", ""); }} hidden type="file" multiple onChange={(event) => { void uploadFiles(event.currentTarget.files); event.currentTarget.value = ""; }} />
            <input ref={archiveUploadRef} hidden type="file" accept=".zip,application/zip" onChange={(event) => { void importArchive(event.currentTarget.files?.[0]).catch(() => window.alert("The ZIP archive could not be imported.")); event.currentTarget.value = ""; }} />
            {creatingFolder && (
              <input
                type="text"
                autoFocus
                placeholder="src"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onBlur={commitNewFolder}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitNewFolder();
                  if (e.key === "Escape") { setCreatingFolder(false); setNewFolderName(""); }
                }}
                style={{ width: "100%", marginBottom: "4px", background: "#1c1c1c", color: "#fff", border: "1px solid #3b82f6", borderRadius: "4px", padding: "4px 8px", fontSize: "12px", fontFamily: "ui-monospace, monospace", outline: "none" }}
              />
            )}
            {creatingFile && (
              <input
                type="text"
                autoFocus
                placeholder="src/utils.js"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                onBlur={commitNewFile}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitNewFile();
                  if (e.key === "Escape") { setCreatingFile(false); setNewFileName(""); }
                }}
                style={{ width: "100%", marginBottom: "4px", background: "#1c1c1c", color: "#fff", border: "1px solid #3b82f6", borderRadius: "4px", padding: "4px 8px", fontSize: "12px", fontFamily: "ui-monospace, monospace", outline: "none" }}
              />
            )}
            {(activeProject.folders ?? []).filter((folder) => !folder.includes("/")).map((folder) => renderFolder(folder))}
            {files.filter((f) => !(activeProject.folders ?? []).some((folder) => f.name.startsWith(`${folder}/`))).map((f) => (
              <div key={f.id} style={{ display: "flex", alignItems: "center", gap: "2px" }}>
                {renamingId === f.id ? (
                  <input type="text" value={renameValue} autoFocus onChange={(e) => setRenameValue(e.target.value)} onBlur={() => { const t = renameValue.trim(); if (t) updateProject((p) => ({ ...p, files: p.files.map((x) => (x.id === f.id ? { ...x, name: t, lang: inferLang(t) } : x)) })); setRenamingId(null); }} onKeyDown={(e) => { if (e.key === "Enter") (e.currentTarget as HTMLInputElement).blur(); if (e.key === "Escape") setRenamingId(null); }} style={{ flex: 1, minWidth: 0, background: "#1c1c1c", color: "#fff", border: "1px solid #3b82f6", borderRadius: "4px", padding: "4px 6px", fontSize: "12px" }} />
                ) : (
                  <button type="button" draggable onDragStart={(event) => { event.dataTransfer.setData("application/x-lycium-file", f.id); event.dataTransfer.effectAllowed = "move"; }} onClick={() => openFile(f.id)} onDoubleClick={() => { setRenamingId(f.id); setRenameValue(f.name); }} className={`cp-file-btn ${activeFile.id === f.id ? "is-active" : ""}`} style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
                    <FileIcon name={f.name} />
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{f.name}</span>
                  </button>
                )}
                <button type="button" onClick={() => duplicateFile(f)} className="cp-file-remove" aria-label={`Duplicate ${f.name}`} title={`Duplicate ${f.name}`}><Copy size={12} /></button>
                <button type="button" onClick={() => downloadFile(f)} className="cp-file-remove" aria-label={`Download ${f.name}`} title={`Download ${f.name}`}><Download size={13} /></button>
                {files.length > 1 && <button type="button" onClick={() => removeFile(f.id)} className="cp-file-remove" aria-label={`Delete ${f.name}`}>×</button>}
              </div>
            ))}

            <button type="button" onClick={() => setShowPackages((p) => !p)} className="cp-explorer-title" style={{ marginTop: "14px", background: "transparent", border: "none", textAlign: "left", cursor: "pointer" }}>
              {showPackages ? "▾" : "▸"} Packages ({activeProject.packages.length})
            </button>
            {showPackages && (
              <>
                {activeProject.packages.map((pkg) => (
                  <div key={pkg} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "2px 8px", fontSize: "11px", color: "#a3a3a3" }}>
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{pkg}</span>
                    <button type="button" onClick={() => updateProject((p) => ({ ...p, packages: p.packages.filter((x) => x !== pkg) }))} style={{ background: "transparent", border: "none", color: "#737373", cursor: "pointer" }}>×</button>
                  </div>
                ))}
                {addingPkg ? (
                  <input
                    type="text"
                    autoFocus
                    placeholder="canvas-confetti"
                    value={newPkgName}
                    onChange={(e) => setNewPkgName(e.target.value)}
                    onBlur={commitNewPkg}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitNewPkg();
                      if (e.key === "Escape") { setAddingPkg(false); setNewPkgName(""); }
                    }}
                    style={{ width: "100%", marginTop: "4px", background: "#1c1c1c", color: "#fff", border: "1px solid #3b82f6", borderRadius: "4px", padding: "4px 8px", fontSize: "11px", fontFamily: "ui-monospace, monospace", outline: "none" }}
                  />
                ) : (
                  <button type="button" onClick={() => { setAddingPkg(true); setNewPkgName(""); }} className="cp-file-btn" style={{ color: "#737373", fontSize: "11px" }}>+ Add package</button>
                )}
              </>
            )}
          </aside>
        )}

        <div className={`cp-editor-pane ${mobilePane !== "editor" ? "cp-is-hidden-mobile" : ""}`}>
          <div className="cp-tabs-bar">
            {files.filter((f) => openFileIds.includes(f.id)).map((f) => (
              <div key={f.id} className={`cp-tab ${activeFile.id === f.id ? "is-active" : ""}`} style={{ paddingRight: "6px" }}>
                <button type="button" onClick={() => setActiveFileId(f.id)} style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "transparent", border: "none", color: "inherit", font: "inherit", cursor: "pointer", padding: 0 }}>
                  <FileIcon name={f.name} />
                  <span>{f.name}</span>
                </button>
                <button
                  type="button"
                  onClick={() => closeTab(f.id)}
                  title={`Close ${f.name}`}
                  style={{ background: "transparent", border: "none", color: "#737373", cursor: "pointer", padding: "0 2px", fontSize: "13px", lineHeight: 1 }}
                >
                  ×
                </button>
              </div>
            ))}
            <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 5, padding: "0 6px" }}>
              <button type="button" className="cp-btn" onClick={() => setSplitEditorFileId((current) => current ? null : files.find((file) => file.id !== activeFile.id && !file.content.startsWith("data:"))?.id ?? null)} aria-pressed={Boolean(splitEditorFileId)}>Split editor</button>
              {splitEditorFile && <select className="cp-select" aria-label="File in split editor" value={splitEditorFile.id} onChange={(event) => setSplitEditorFileId(event.target.value)}>{files.filter((file) => !file.content.startsWith("data:")).map((file) => <option key={file.id} value={file.id}>{file.name}</option>)}</select>}
            </div>
          </div>
          {openFileIds.length === 0 ? (
            <div style={{ flex: 1, display: "grid", placeItems: "center", color: "#525252", fontSize: "13px" }}>
              Select a file from Explorer to start editing
            </div>
          ) : (
            <div className={`cp-editor-body${splitEditorFile ? " cp-editor-body-split" : ""}`}>
              <div className="cp-editor-surface">{renderEditor(activeFile, "primary")}</div>
              {splitEditorFile && <><div className="cp-editor-divider" /><div className="cp-editor-surface">{renderEditor(splitEditorFile, "split")}</div></>}
            </div>
          )}
        </div>

        <div role="separator" aria-label="Resize editor and preview" aria-orientation="vertical" aria-valuemin={25} aria-valuemax={75} aria-valuenow={Math.round(editorPct)} tabIndex={0} onKeyDown={(event) => {
          if (event.key === "ArrowLeft" || event.key === "ArrowDown") { event.preventDefault(); setEditorPct((value) => Math.max(25, value - 3)); }
          else if (event.key === "ArrowRight" || event.key === "ArrowUp") { event.preventDefault(); setEditorPct((value) => Math.min(75, value + 3)); }
          else if (event.key === "Home") { event.preventDefault(); setEditorPct(25); }
          else if (event.key === "End") { event.preventDefault(); setEditorPct(75); }
        }} onMouseDown={() => setDragging(true)} className={`cp-resizer ${dragging ? "is-dragging" : ""}`} />

        <div
          className={`cp-right-pane ${mobilePane !== "preview" ? "cp-is-hidden-mobile" : ""}`}
          style={previewFullscreen ? { position: "fixed", inset: 0, zIndex: 50 } : undefined}
        >
          <div className="cp-pane-header">
            <span>Preview · <span style={{ color: previewStopped ? "#a3a3a3" : "#22c55e" }}>{previewStopped ? "● Stopped" : "● Live"}</span></span>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <form onSubmit={(event) => { event.preventDefault(); navigatePreview(previewPath); }}><input className="cp-preview-location" aria-label="Preview path" value={previewPath} onChange={(event) => setPreviewPath(event.target.value)} onBlur={(event) => navigatePreview(event.target.value)} /></form>
              <button type="button" onClick={triggerRun} className="cp-icon-btn" title="Refresh Preview"><RefreshCw size={13} /></button>
              <button type="button" onClick={() => setPreviewStopped(true)} className="cp-icon-btn" title="Stop Preview" aria-label="Stop Preview" disabled={previewStopped}><Square size={13} /></button>
              <button type="button" onClick={() => setPreviewDark((d) => !d)} className="cp-btn" style={{ padding: "2px 6px", fontSize: "11px" }}>{previewDark ? "Dark" : "Light"}</button>
              <button type="button" onClick={() => { const next = !inspectionMode; setInspectionMode(next); iframeRef.current?.contentWindow?.postMessage({ type: "lycium-inspect-mode", token: sessionToken, enabled: next }, "*"); }} className={`cp-btn ${inspectionMode ? "cp-btn-active" : ""}`} title="Click an element to inspect its DOM and computed styles">Inspect</button>
              <button type="button" onClick={() => setShowNetwork((value) => !value)} className={`cp-btn ${showNetwork ? "cp-btn-active" : ""}`} title="Inspect preview network requests">Network {networkEntries.length ? `(${networkEntries.length})` : ""}</button>
              <button type="button" onClick={openStandalonePreview} className="cp-icon-btn" title="Open isolated preview in a new tab" aria-label="Open preview in a new tab"><ExternalLink size={13} /></button>
              <button type="button" onClick={() => setPreviewFullscreen((f) => !f)} className="cp-icon-btn" title={previewFullscreen ? "Exit Fullscreen" : "Fullscreen Preview"}>
                {previewFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              </button>
            </div>
          </div>
          <div className="cp-preview-wrap" style={{ background: previewDark ? "#101010" : "#e5e5e5" }}>
            <iframe ref={iframeRef} key={runKey} title="Code Sandbox Preview" sandbox="allow-scripts" srcDoc={previewStopped ? "about:blank" : srcDoc} style={{ width: viewport }} className="cp-iframe" />
          </div>
          {inspectionResult && <section className="cp-inspection-result" aria-label="Inspected element"><header><strong>Element inspection</strong><button type="button" className="cp-btn" onClick={() => setInspectionResult(null)}>Clear</button></header><pre>{JSON.stringify(inspectionResult, null, 2)}</pre></section>}
          {showNetwork && <section className="cp-network-panel" aria-label="Network requests"><header><strong>Requests ({networkEntries.length})</strong><button type="button" className="cp-btn" onClick={() => setNetworkEntries([])}>Clear</button></header><div>{networkEntries.length ? networkEntries.slice().reverse().map((request, index) => <article key={`${request.time}-${index}`}><span className={request.error ? "is-error" : ""}>{request.status ?? (request.error ? "ERR" : "…")}</span><code>{request.method}</code><code title={request.url}>{request.url}</code><small>{request.durationMs} ms{request.contentType ? ` · ${request.contentType}` : ""}{request.error ? ` · ${request.error}` : ""}</small></article>) : <small>No requests captured.</small>}</div></section>}
          {!consoleCollapsed && (
            <div
              role="separator"
              tabIndex={0}
              aria-label="Resize console"
              aria-orientation="horizontal"
              aria-valuemin={80}
              aria-valuemax={360}
              aria-valuenow={consoleHeight}
              onKeyDown={(event) => {
                if (event.key === "ArrowUp" || event.key === "ArrowRight") { event.preventDefault(); setConsoleHeight((height) => Math.min(360, height + 20)); }
                else if (event.key === "ArrowDown" || event.key === "ArrowLeft") { event.preventDefault(); setConsoleHeight((height) => Math.max(80, height - 20)); }
                else if (event.key === "Home") { event.preventDefault(); setConsoleHeight(80); }
                else if (event.key === "End") { event.preventDefault(); setConsoleHeight(360); }
              }}
              onMouseDown={() => setDraggingConsole(true)}
              style={{ height: "4px", cursor: "row-resize", background: draggingConsole ? "#3b82f6" : "#262626" }}
            />
          )}
          <div className="cp-console" style={{ height: consoleCollapsed ? "34px" : `${consoleHeight}px` }}>
            <div className="cp-console-head">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span>Console ({visibleLogs.length})</span>
                {!consoleCollapsed && (["all", "log", "error"] as const).map((lvl) => <button key={lvl} type="button" onClick={() => setLogFilter(lvl)} className={`cp-btn ${logFilter === lvl ? "cp-btn-active" : ""}`} style={{ padding: "1px 6px", fontSize: "11px" }}>{lvl}</button>)}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                {!consoleCollapsed && <><label className="cp-autorun" style={{ fontSize: "11px" }}><input type="checkbox" checked={clearOnRun} onChange={(e) => setClearOnRun(e.target.checked)} />Clear on run</label><button type="button" onClick={() => setLogs([])} className="cp-btn" style={{ padding: "2px 8px" }}>Clear</button></>}
                <button type="button" onClick={() => setConsoleCollapsed((c) => !c)} className="cp-btn" style={{ padding: "2px 8px" }}>{consoleCollapsed ? "Expand" : "Minimize"}</button>
              </div>
            </div>
            {!consoleCollapsed && (
              <>
                <div className="cp-console-logs">
                  {visibleLogs.length === 0 ? <div style={{ color: "#525252" }}>No console output yet.</div> : visibleLogs.map((l, i) => <div key={i} style={{ color: l.level === "error" ? "#f87171" : l.level === "warn" ? "#fbbf24" : "#e5e5e5" }}><span style={{ color: "#525252" }}>[{l.time}]</span> {l.line ? `[L${l.line}] ` : ""}&gt; {l.fileName ? <button type="button" onClick={() => openConsoleLocation(l)} className="cp-console-source">{l.fileName}</button> : null} {l.text}</div>)}
                  <div ref={consoleEndRef} />
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const raw = replInput.trim();
                    if (!raw) return;
                    setReplHistory((h) => [raw, ...h.slice(0, 29)]);
                    setReplIdx(-1);
                    const time = new Date().toLocaleTimeString([], { hour12: false });
                    if (raw === "clear") {
                      setLogs([]);
                    } else if (raw === "help") {
                      setLogs((prev) => [...prev, { level: "log", time, text: "Commands: clear, files, run, help — or any JS expression" }]);
                    } else if (raw === "files") {
                      setLogs((prev) => [...prev, { level: "log", time, text: files.map((f) => f.name).join("  ") }]);
                    } else if (raw === "run") {
                      triggerRun();
                    } else {
                      iframeRef.current?.contentWindow?.postMessage({ type: "lycium-repl", token: sessionToken, code: raw }, "*");
                    }
                    setReplInput("");
                  }}
                  style={{ display: "flex", gap: "6px", borderTop: "1px solid #262626", paddingTop: "4px", marginTop: "4px" }}
                >
                  <span style={{ color: "#3b82f6" }}>&gt;</span>
                  <input
                    type="text"
                    value={replInput}
                    onChange={(e) => setReplInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowUp" && replHistory.length > 0) {
                        e.preventDefault();
                        const next = Math.min(replHistory.length - 1, replIdx + 1);
                        setReplIdx(next);
                        setReplInput(replHistory[next]);
                      } else if (e.key === "ArrowDown") {
                        e.preventDefault();
                        const next = replIdx - 1;
                        setReplIdx(next);
                        setReplInput(next >= 0 ? replHistory[next] : "");
                      }
                    }}
                    placeholder="JS or command (help, clear, files, run)..."
                    style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "#e5e5e5", fontSize: "12px", fontFamily: "inherit" }}
                  />
                </form>
              </>
            )}
          </div>
        </div>
      </div>

      <footer className="cp-statusbar">
        <span>Local project · {saveState === "saving" ? "Saving…" : saveState === "error" ? "Save failed" : "Saved"}{formatStatus ? ` · ${formatStatus}` : ""}{errorCount > 0 ? ` · ${errorCount} error(s)` : ""}</span>
        {undoProject && <button type="button" className="cp-undo-action" onClick={undoLastDelete}>Undo file change</button>}
        <span>Ln {cursor.ln}, Col {cursor.col} · Spaces: 2 · UTF-8 · {activeFile.lang.toUpperCase()}</span>
      </footer>
    </div>
  );
}
