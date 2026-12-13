import type { CSSProperties } from "react";
import { createNotebook, getNotebookFolder, getNotebookLanguage, getNotebookTitle, type NotebookDocument } from "./notebookModel";
import type { NotebookKernelStatus } from "./notebookKernelSandbox";
import type { NotebookSummary } from "./notebookStorage";

export function buildNotebookDisplayState({
  notebook, kernelStatus, filter, summaries, activeTabIds, sidebarWidth, files, filesNotebookId,
}: {
  notebook: NotebookDocument | null;
  kernelStatus: NotebookKernelStatus;
  filter: string;
  summaries: NotebookSummary[];
  activeTabIds: string[];
  sidebarWidth: number;
  files: import("./notebookModel").NotebookDataFile[];
  filesNotebookId: string;
}) {
  const language = getNotebookLanguage(notebook ?? createNotebook());
  const kernelText = kernelStatus === "busy" ? "Running"
    : kernelStatus === "loading-packages" ? "Loading packages"
      : kernelStatus === "starting" ? "Starting kernel"
        : kernelStatus === "restarting" ? "Restarting"
          : kernelStatus === "error" ? "Kernel issue"
            : language === "python" ? `Python 3 · ${kernelStatus === "ready" ? "Ready" : "Not started"}` : "JavaScript · Ready";
  const normalizedFilter = filter.trim().toLowerCase();
  const visibleSummaries = normalizedFilter
    ? summaries.filter(item => `${item.title} ${item.folder}`.toLowerCase().includes(normalizedFilter))
    : summaries;
  const folders = [...new Set(visibleSummaries.map(item => item.folder))];
  const tabs = activeTabIds.map(id => summaries.find(item => item.id === id) ?? (notebook?.id === id
    ? { id, title: getNotebookTitle(notebook), folder: getNotebookFolder(notebook), updatedAt: "" }
    : null)).filter((item): item is NotebookSummary => Boolean(item));
  const activeFiles = notebook && filesNotebookId === notebook.id ? files : [];
  return { kernelText, visibleSummaries, folders, tabs, activeFiles, workspaceStyle: { "--notebook-sidebar-width": `${sidebarWidth}px` } as CSSProperties };
}
