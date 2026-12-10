"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import "./studentUtilities.css";

type JobStage = "Applied" | "Interview" | "Offer" | "Rejected";
type JobApp = { id: string; company: string; role: string; stage: JobStage; followUp: string };
const STORAGE_KEY = "lycium-job-tracker-v1";

export function JobTrackerUtility() {
  const [apps, setApps] = useState<JobApp[]>([]);
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [stage, setStage] = useState<JobStage>("Applied");

  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setApps(JSON.parse(raw) as JobApp[]); } catch { /* Optional */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(apps)); } catch { /* Optional */ }
  }, [apps]);

  const addApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !role.trim()) return;
    setApps((curr) => [{ id: `job-${Date.now()}`, company: company.trim(), role: role.trim(), stage, followUp: "" }, ...curr]);
    setCompany("");
    setRole("");
  };

  return (
    <div className="utility-chemistry">
      <form onSubmit={addApp} className="utility-subgrid">
        <input aria-label="Company" placeholder="Company" value={company} onChange={(e) => setCompany(e.target.value)} />
        <input aria-label="Role" placeholder="Role / Position" value={role} onChange={(e) => setRole(e.target.value)} />
        <select aria-label="Stage" value={stage} onChange={(e) => setStage(e.target.value as JobStage)}>
          <option value="Applied">Applied</option>
          <option value="Interview">Interview</option>
          <option value="Offer">Offer</option>
          <option value="Rejected">Rejected</option>
        </select>
        <button type="submit" className="utility-primary-button"><Plus size={14} /> Add</button>
      </form>

      <div className="utility-data-results">
        <div><span>Total applications</span><strong>{apps.length} ({apps.filter((a) => a.stage === "Interview").length} interviewing)</strong></div>
      </div>

      {apps.length > 0 && (
        <div className="utility-list-card">
          {apps.map((app) => (
            <div key={app.id} className="utility-list-row">
              <span><strong>{app.company}</strong> — {app.role}</span>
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
                <button type="button" className="utility-chip" aria-label={`Remove ${app.company}`} onClick={() => setApps((curr) => curr.filter((a) => a.id !== app.id))}>
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
