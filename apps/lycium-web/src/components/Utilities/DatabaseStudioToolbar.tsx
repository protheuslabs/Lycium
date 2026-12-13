"use client";

import type { FormEvent, Dispatch, SetStateAction } from "react";
import { Columns3, Database, Download, LoaderCircle, Network, Play, Plus, Save, Table2, Upload, X } from "lucide-react";
import type { DatabaseProject } from "../../runtime/databaseProjectRepository";

export function DatabaseStudioToolbar({ activeProject, projects, onSelect, backupBusy, onExport, onRestore, onCreateQuery, onCreateTable, onDesign, showDiagram, onToggleDiagram, onSave, busy, hasSession, onRun, createOpen, onToggleCreate, projectName, setProjectName, onCreateProject, onCancelCreate }: {
  activeProject: DatabaseProject | null; projects: DatabaseProject[]; onSelect: (id: string) => void;
  backupBusy: boolean; onExport: () => void; onRestore: (file: File | undefined) => void;
  onCreateQuery: () => void; onCreateTable: () => void; onDesign: () => void;
  showDiagram: boolean; onToggleDiagram: () => void; onSave: () => void; busy: boolean; hasSession: boolean; onRun: () => void;
  createOpen: boolean; onToggleCreate: () => void; projectName: string; setProjectName: Dispatch<SetStateAction<string>>;
  onCreateProject: (event: FormEvent<HTMLFormElement>) => void; onCancelCreate: () => void;
}) {
  return <>
    <div className="database-studio-toolbar">
      <div className="database-studio-project-picker"><Database size={16} aria-hidden="true"/>
        {activeProject ? <select aria-label="Database project" value={activeProject.id} onChange={event => onSelect(event.target.value)}>{projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}</select> : <strong>Database Studio</strong>}
        {activeProject && <span className="database-studio-engine-pill">PostgreSQL</span>}
      </div>
      <div className="database-studio-actions">
        <button type="button" onClick={onToggleCreate}><Plus size={15}/> New database</button>
        <button type="button" disabled={!activeProject || backupBusy} onClick={onExport}><Download size={15}/> Backup</button>
        <label className="database-studio-file-action"><Upload size={15}/> Restore backup<input type="file" accept=".gz,.tar.gz,application/gzip" hidden disabled={backupBusy} onChange={event => { onRestore(event.target.files?.[0]); event.currentTarget.value = ""; }}/></label>
        <button type="button" onClick={onCreateQuery} disabled={!activeProject}><Plus size={15}/> New query</button>
        <button type="button" onClick={onCreateTable} disabled={!hasSession}><Table2 size={15}/> New table</button>
        <button type="button" onClick={onDesign} disabled={!hasSession}><Columns3 size={15}/> Design schema</button>
        <button type="button" onClick={onToggleDiagram} disabled={!hasSession}><Network size={15}/> {showDiagram ? "SQL workspace" : "ER diagram"}</button>
        <button type="button" onClick={onSave} disabled={!activeProject}><Save size={15}/> Save</button>
        <button type="button" className="is-primary" onClick={onRun} disabled={!hasSession || busy}>{busy ? <LoaderCircle size={15} className="is-spinning"/> : <Play size={15}/>} Run</button>
      </div>
    </div>
    {createOpen && <form className="database-studio-create-form" onSubmit={onCreateProject}>
      <label htmlFor="database-project-name">New local PostgreSQL database</label>
      <input id="database-project-name" autoFocus maxLength={80} value={projectName} onChange={event => setProjectName(event.target.value)} placeholder="e.g. Biology lab data"/>
      <button type="submit" className="is-primary"><Plus size={14}/> Create database</button>
      <button type="button" aria-label="Cancel database creation" onClick={onCancelCreate}><X size={15}/></button>
    </form>}
  </>;
}
