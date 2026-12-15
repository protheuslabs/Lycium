import type { ChangeEvent } from "react";
import { Columns3, Database, Download, LoaderCircle, Network, Play, Plus, Save, Table2, Upload } from "lucide-react";
import type { DatabaseProject } from "../../runtime/databaseProjectRepository";

export function DatabaseStudioToolbar({
  activeProject, projects, backupBusy, busy, sessionReady, diagramVisible,
  onSelectProject, onCreate, onBackup, onRestore, onNewQuery, onNewTable, onDesign, onToggleDiagram, onSave, onRun,
}: {
  activeProject: DatabaseProject | null;
  projects: DatabaseProject[];
  backupBusy: boolean;
  busy: boolean;
  sessionReady: boolean;
  diagramVisible: boolean;
  onSelectProject: (id: string) => void;
  onCreate: () => void;
  onBackup: () => void;
  onRestore: (event: ChangeEvent<HTMLInputElement>) => void;
  onNewQuery: () => void;
  onNewTable: () => void;
  onDesign: () => void;
  onToggleDiagram: () => void;
  onSave: () => void;
  onRun: () => void;
}) {
  return <div className="database-studio-toolbar">
    <div className="database-studio-project-picker">
      <Database size={16} aria-hidden="true"/>
      {activeProject ? <select aria-label="Database project" value={activeProject.id} onChange={(event) => onSelectProject(event.target.value)}>
        {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
      </select> : <strong>Database Studio</strong>}
      {activeProject && <span className="database-studio-engine-pill">PostgreSQL</span>}
    </div>
    <div className="database-studio-actions">
      <button type="button" onClick={onCreate}><Plus size={15}/> New database</button>
      <button type="button" disabled={!activeProject || backupBusy} onClick={onBackup}><Download size={15}/> Backup</button>
      <label className="database-studio-file-action"><Upload size={15}/> Restore backup<input type="file" accept=".gz,.tar.gz,application/gzip" hidden disabled={backupBusy} onChange={onRestore}/></label>
      <button type="button" onClick={onNewQuery} disabled={!activeProject}><Plus size={15}/> New query</button>
      <button type="button" onClick={onNewTable} disabled={!sessionReady}><Table2 size={15}/> New table</button>
      <button type="button" onClick={onDesign} disabled={!sessionReady}><Columns3 size={15}/> Design schema</button>
      <button type="button" onClick={onToggleDiagram} disabled={!sessionReady}><Network size={15}/> {diagramVisible ? "SQL workspace" : "ER diagram"}</button>
      <button type="button" onClick={onSave} disabled={!activeProject}><Save size={15}/> Save</button>
      <button type="button" className="is-primary" onClick={onRun} disabled={!sessionReady || busy}>{busy ? <LoaderCircle size={15} className="is-spinning"/> : <Play size={15}/>} Run</button>
    </div>
  </div>;
}
