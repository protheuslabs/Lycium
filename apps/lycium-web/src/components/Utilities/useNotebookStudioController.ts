import { useMemo, type CSSProperties } from "react";
import { createNotebook, getNotebookFolder, getNotebookLanguage, getNotebookTitle } from "./notebookModel";
import { useNotebookStudioState } from "./useNotebookStudioState";
import { useNotebookStudioRuntime } from "./useNotebookStudioRuntime";
import { useNotebookStudioActions } from "./useNotebookStudioActions";
import type { NotebookSummary } from "./notebookStorage";

export function useNotebookStudioController() {
  const state = useNotebookStudioState();
  const runtime = useNotebookStudioRuntime(state);
  const actions = useNotebookStudioActions(state, runtime);
  const { notebook, kernelStatus, summaries, activeTabIds, sidebarWidth, notebookFilter, filesNotebookId, files } = state;
  const kernelText = useMemo(() => {
    if (kernelStatus === "busy") return "Running";
    if (kernelStatus === "loading-packages") return "Loading packages";
    if (kernelStatus === "starting") return "Starting kernel";
    if (kernelStatus === "restarting") return "Restarting";
    if (kernelStatus === "error") return "Kernel issue";
    if (kernelStatus === "ready") return getNotebookLanguage(notebook ?? createNotebook()) === "python" ? "Python 3 · Ready" : "JavaScript · Ready";
    return getNotebookLanguage(notebook ?? createNotebook()) === "python" ? "Python 3 · Not started" : "JavaScript · Ready";
  }, [kernelStatus, notebook]);

  const visibleSummaries = useMemo(() => {
    const filter = notebookFilter.trim().toLowerCase();
    return filter ? summaries.filter(item => `${item.title} ${item.folder}`.toLowerCase().includes(filter)) : summaries;
  }, [notebookFilter, summaries]);
  const folders = useMemo(() => [...new Set(visibleSummaries.map(item => item.folder))], [visibleSummaries]);
  const tabs = activeTabIds.map(id => summaries.find(item => item.id === id) ?? (notebook?.id === id ? { id, title: getNotebookTitle(notebook), folder: getNotebookFolder(notebook), updatedAt: "" } : null)).filter((item): item is NotebookSummary => Boolean(item));
  const workspaceStyle = { "--notebook-sidebar-width": `${sidebarWidth}px` } as CSSProperties;
  const activeFiles = notebook && filesNotebookId === notebook.id ? files : [];

  return { ...state, ...runtime, ...actions, kernelText, visibleSummaries, folders, tabs, workspaceStyle, activeFiles };
}
