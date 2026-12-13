import { AlertCircle, Check, ChevronRight, LoaderCircle, X } from "lucide-react";
import type { DatabaseProject } from "../../runtime/databaseProjectRepository";

export function DatabaseStudioQueryTabs({
  project, sidebarOpen, saveState, onToggleSidebar, onSelectTab, onCloseTab,
}: {
  project: DatabaseProject;
  sidebarOpen: boolean;
  saveState: "saved" | "saving" | "error";
  onToggleSidebar: () => void;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
}) {
  return <div className="database-studio-tabs-bar">
    <button type="button" className="database-studio-sidebar-toggle" aria-label={sidebarOpen ? "Collapse database explorer" : "Expand database explorer"} onClick={onToggleSidebar}><ChevronRight size={15}/></button>
    <div className="database-studio-query-tabs" role="tablist" aria-label="SQL query tabs">
      {project.queryTabs.map((tab) => <div className={`database-studio-query-tab${project.activeQueryTabId === tab.id ? " is-active" : ""}`} key={tab.id}>
        <button type="button" role="tab" aria-selected={project.activeQueryTabId === tab.id} onClick={() => onSelectTab(tab.id)}>{tab.name}</button>
        {project.queryTabs.length > 1 && <button type="button" aria-label={`Close ${tab.name}`} onClick={() => onCloseTab(tab.id)}><X size={12}/></button>}
      </div>)}
    </div>
    <span className={`database-studio-save-state is-${saveState}`} role="status">
      {saveState === "saving" ? <LoaderCircle size={12} className="is-spinning"/> : saveState === "saved" ? <Check size={12}/> : <AlertCircle size={12}/>}
      {saveState === "saving" ? "Saving" : saveState === "saved" ? "Saved locally" : "Save failed"}
    </span>
  </div>;
}
