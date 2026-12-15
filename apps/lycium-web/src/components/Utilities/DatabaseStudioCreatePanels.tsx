import type { Dispatch, FormEvent, SetStateAction } from "react";
import { Database, Plus, X } from "lucide-react";

export function DatabaseStudioCreateForm({ name, setName, onSubmit, onCancel }: {
  name: string;
  setName: Dispatch<SetStateAction<string>>;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
}) {
  return <form className="database-studio-create-form" onSubmit={onSubmit}>
    <label htmlFor="database-project-name">New local PostgreSQL database</label>
    <input id="database-project-name" autoFocus maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Biology lab data"/>
    <button type="submit" className="is-primary"><Plus size={14}/> Create database</button>
    <button type="button" aria-label="Cancel database creation" onClick={onCancel}><X size={15}/></button>
  </form>;
}

export function DatabaseStudioEmptyState({ onCreate }: { onCreate: () => void }) {
  return <div className="database-studio-empty-state">
    <div className="database-studio-empty-icon"><Database size={28}/></div>
    <h2>Create your first local database</h2>
    <p>Each project gets an isolated PostgreSQL database stored in this browser. No server or sample records are required.</p>
    <button type="button" className="is-primary" onClick={onCreate}><Plus size={16}/> Create database</button>
    <small>Local browser storage can be cleared by browser settings. Download periodic backups to keep a copy.</small>
  </div>;
}
