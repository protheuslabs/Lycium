"use client";

import { useEffect, useState } from "react";
import { Download, Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";
import "./jobTrackerRefinements.css";

type JobStage = "Applied" | "Interview" | "Offer" | "Rejected";
type JobApp = { id: string; company: string; role: string; stage: JobStage; followUp: string };
const STORAGE_KEY = "lycium-job-tracker-v1";

export function JobTrackerUtility() {
  const [apps, setApps] = useState<JobApp[]>([]);
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [stage, setStage] = useState<JobStage>("Applied");
  const [followUp, setFollowUp] = useState("");
  const [stageFilter, setStageFilter] = useState<"All" | JobStage>("All");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setApps(JSON.parse(raw) as JobApp[]); } catch { /* Optional */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(apps)); } catch { /* Optional */ }
  }, [apps, hydrated]);

  const addApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !role.trim()) return;
    setApps((curr) => [{ id: crypto.randomUUID(), company: company.trim(), role: role.trim(), stage, followUp }, ...curr]);
    setCompany("");
    setRole("");
    setFollowUp("");
  };

  const filteredApps = apps.filter((app) => stageFilter === "All" || app.stage === stageFilter);
  const exportApps = () => {
    const quote = (value: string) => `"${(/^\s*[=+\-@]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;
    const rows = [["Company", "Role", "Stage", "Follow-up date"], ...apps.map((app) => [app.company, app.role, app.stage, app.followUp])];
    const url = URL.createObjectURL(new Blob([rows.map((row) => row.map(quote).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "lycium-job-applications.csv"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="utility-chemistry job-tracker">
      <form onSubmit={addApp} className="job-tracker-form">
        <input aria-label="Company" placeholder="Company" value={company} onChange={(e) => setCompany(e.target.value)} />
        <input aria-label="Role" placeholder="Role / Position" value={role} onChange={(e) => setRole(e.target.value)} />
        <select aria-label="Stage" value={stage} onChange={(e) => setStage(e.target.value as JobStage)}>
          <option value="Applied">Applied</option>
          <option value="Interview">Interview</option>
          <option value="Offer">Offer</option>
          <option value="Rejected">Rejected</option>
        </select>
        <label className="job-follow-up-label">Follow-up date<input type="date" aria-label="Follow-up date" value={followUp} onChange={(event) => setFollowUp(event.target.value)} /></label>
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Add</button>
      </form>

      <div className="job-tracker-summary">
        {(["Applied", "Interview", "Offer", "Rejected"] as const).map((item) => <button type="button" key={item} aria-pressed={stageFilter === item} onClick={() => setStageFilter((current) => current === item ? "All" : item)}><span>{item}</span><strong>{apps.filter((app) => app.stage === item).length}</strong></button>)}
        <button type="button" aria-pressed={stageFilter === "All"} onClick={() => setStageFilter("All")}><span>All</span><strong>{apps.length}</strong></button>
        <button type="button" className="job-tracker-export" onClick={exportApps} disabled={!apps.length}><Download size={13}/> CSV</button>
      </div>

      {apps.length > 0 && (
        <div className="job-tracker-list">
          {filteredApps.map((app) => (
            <article key={app.id} className="job-tracker-card">
              <div className="job-tracker-role"><strong>{app.company}</strong><span>{app.role}</span>{app.followUp && <small>Follow up · {app.followUp}</small>}</div>
              <div className="utility-row-actions">
                <select
                  aria-label={`Stage for ${app.company}`}
                  value={app.stage}
                  onChange={(e) => setApps((curr) => curr.map((a) => (a.id === app.id ? { ...a, stage: e.target.value as JobStage } : a)))}
                >
                  <option value="Applied">Applied</option>
                  <option value="Interview">Interview</option>
                  <option value="Offer">Offer</option>
                  <option value="Rejected">Rejected</option>
                </select>
                <input type="date" aria-label={`Follow-up date for ${app.company}`} value={app.followUp} onChange={(event) => setApps((curr) => curr.map((item) => item.id === app.id ? { ...item, followUp: event.target.value } : item))} />
                <button type="button" className="utility-chip" aria-label={`Remove ${app.company}`} onClick={() => setApps((curr) => curr.filter((a) => a.id !== app.id))}>
                  <Trash2 size={12} />
                </button>
              </div>
            </article>
          ))}
          {filteredApps.length === 0 && <p className="job-tracker-empty">No applications in this stage.</p>}
        </div>
      )}
    </div>
  );
}
