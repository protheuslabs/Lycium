import { compareJobCrmBackups, type JobCrmBackupReview } from "./jobCrmBackupReview";
import type { JobCrmWorkspace } from "./jobApplicationCrmModel";

function time(value?: string) { return value && Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleString() : "Unknown"; }
const labels = { "local-only": "Only on this device", "backup-only": "Only in backup", changed: "Different record" };

export function JobCrmBackupReviewPanel({ local, backup, filename, busy, onCancel, onRestore }: { local: JobCrmWorkspace; backup: JobCrmBackupReview; filename: string; busy: boolean; onCancel: () => void; onRestore: () => void }) {
  const comparison = compareJobCrmBackups(local, backup.workspace);
  return <section className="job-crm-panel job-crm-backup-review" aria-label="Backup comparison">
    <header className="job-crm-panel-heading"><div><h3>Review backup before replacing</h3><p>{filename} · Exported {time(backup.exportedAt)}</p></div><button type="button" onClick={onCancel}>Close comparison</button></header>
    <p>Nothing has been imported. Compare the file with the local records before choosing whether to restore it. Change counts are device-local, not a sync indicator.</p>
    <div className="job-crm-backup-snapshots"><div><strong>This device</strong><span>{local.revision} changes · Last saved {time(local.updatedAt)}</span></div><div><strong>Selected backup</strong><span>{backup.workspace.revision} changes · Last saved {time(backup.workspace.updatedAt)}</span></div></div>
    <div className="job-crm-backup-table"><table><thead><tr><th scope="col">Records</th><th scope="col">Device</th><th scope="col">Backup</th><th scope="col">Device only</th><th scope="col">Backup only</th><th scope="col">Different</th></tr></thead><tbody>{comparison.rows.map(row => <tr key={row.collection}><th scope="row">{row.collection}</th><td>{row.localCount}</td><td>{row.backupCount}</td><td>{row.localOnly}</td><td>{row.backupOnly}</td><td>{row.changed}</td></tr>)}</tbody></table></div>
    {comparison.applicationChanges.length > 0 && <details open><summary>Review {comparison.applicationChanges.length} different application records</summary><ul>{comparison.applicationChanges.map(change => <li key={change.id}><strong>{labels[change.state]}</strong>{change.local && <span>Device: {change.local}</span>}{change.backup && <span>Backup: {change.backup}</span>}</li>)}</ul></details>}
    <p>Records are matched by exact IDs, not role names. Document metadata is compared, not attachment contents. Restore replaces all local records and files; this is not a merge.</p>
    <div className="job-crm-backup-actions"><button className="job-crm-secondary" onClick={onCancel} disabled={busy}>Keep this device</button><button className="job-crm-secondary" onClick={onRestore} disabled={busy}>Replace with backup…</button></div>
  </section>;
}
