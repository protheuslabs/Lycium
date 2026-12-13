import { Database, Plus } from "lucide-react";

export function DatabaseStudioEmptyState({ onCreate }: { onCreate: () => void }) {
  return <div className="database-studio-empty-state">
    <div className="database-studio-empty-icon"><Database size={28}/></div>
    <h2>Create your first local database</h2>
    <p>Each project gets an isolated PostgreSQL database stored in this browser. No server or sample records are required.</p>
    <button type="button" className="is-primary" onClick={onCreate}><Plus size={16}/> Create database</button>
    <small>Local browser storage can be cleared by browser settings. Download periodic backups to keep a copy.</small>
  </div>;
}
