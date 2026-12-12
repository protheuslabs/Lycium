"use client";

import { useMemo, useState } from "react";
import { COMMON_TIMEZONES, computeTimezoneOverlap, type TimezoneParticipant } from "./timezoneOverlapModel";
import "./studentUtilities.css";

const INITIAL_PEOPLE: TimezoneParticipant[] = [
  { id: "p1", label: "Alex (US West)", timeZone: "America/Los_Angeles", startHour: 9, endHour: 20 },
  { id: "p2", label: "Sam (US East)", timeZone: "America/New_York", startHour: 9, endHour: 20 },
  { id: "p3", label: "Mira (London)", timeZone: "Europe/London", startHour: 9, endHour: 21 },
];

export function TimezoneOverlapUtility() {
  const [dateIso, setDateIso] = useState(() => new Date().toISOString().slice(0, 10));
  const [members, setMembers] = useState<TimezoneParticipant[]>(INITIAL_PEOPLE);
  const [copied, setCopied] = useState("");

  const { rows, windows, error } = useMemo(() => {
    try {
      return { ...computeTimezoneOverlap(members, dateIso), error: "" };
    } catch (cause) {
      return { rows: [], windows: [], error: cause instanceof Error ? cause.message : "Check the meeting details." };
    }
  }, [members, dateIso]);

  const addMember = () => {
    if (members.length >= 6) return;
    setMembers(curr => [...curr, { id: `p${Date.now()}`, label: `Member ${curr.length + 1}`, timeZone: "Asia/Tokyo", startHour: 9, endHour: 21 }]);
  };

  const updateHour = (id: string, field: "startHour" | "endHour", value: number) => {
    setMembers(curr => curr.map(member => member.id === id ? { ...member, [field]: value } : member));
  };

  const copyWindow = async (lines: string[]) => {
    try {
      await navigator.clipboard.writeText(`Mutual meeting times (${dateIso} UTC; hourly start times):\n${lines.join("\n")}`);
      setCopied("Copied meeting times!");
    } catch {
      setCopied("Clipboard unavailable in this context.");
    }
  };

  return (
    <div className="utility-chemistry">
      <div className="utility-row-actions">
        <label className="utility-chem-field" style={{ flex: "1 1 160px" }}>
          <span>Meeting date (UTC)</span>
          <input type="date" aria-label="Meeting date (UTC)" value={dateIso} onChange={e => setDateIso(e.target.value)} />
        </label>
        <button type="button" className="utility-chem-action" onClick={addMember} disabled={members.length >= 6}>+ Add member</button>
      </div>

      <div className="utility-list-card">
        {members.map(person => (
          <div key={person.id} className="utility-list-row">
            <input
              aria-label={`Name for ${person.label}`}
              value={person.label}
              onChange={e => setMembers(curr => curr.map(m => (m.id === person.id ? { ...m, label: e.target.value } : m)))}
              style={{ flex: "1 1 120px", minHeight: 34, padding: "4px 8px", border: "1px solid var(--lycium-color-border)", borderRadius: 6, background: "var(--lycium-color-surface)", color: "inherit" }}
            />
            <select
              aria-label={`Timezone for ${person.label}`}
              value={person.timeZone}
              onChange={e => setMembers(curr => curr.map(m => (m.id === person.id ? { ...m, timeZone: e.target.value } : m)))}
              style={{ minHeight: 34, padding: "4px 8px", border: "1px solid var(--lycium-color-border)", borderRadius: 6, background: "var(--lycium-color-surface)", color: "inherit" }}
            >
              {COMMON_TIMEZONES.map(tz => <option key={tz} value={tz}>{tz}</option>)}
            </select>
            <label style={{ fontSize: ".75rem" }}>
              Awake:
              <input type="number" min={0} max={23} aria-label={`Availability start hour for ${person.label}`} value={Number.isNaN(person.startHour) ? "" : person.startHour} onChange={e => updateHour(person.id, "startHour", e.currentTarget.valueAsNumber)} style={{ width: 46, marginLeft: 4 }} />
              –
              <input type="number" min={0} max={23} aria-label={`Availability end hour for ${person.label}`} value={Number.isNaN(person.endHour) ? "" : person.endHour} onChange={e => updateHour(person.id, "endHour", e.currentTarget.valueAsNumber)} style={{ width: 46, marginLeft: 4 }} />
            </label>
            {members.length > 2 && (
              <button type="button" className="utility-chip" onClick={() => setMembers(curr => curr.filter(m => m.id !== person.id))}>Remove</button>
            )}
          </div>
        ))}
      </div>

      {error ? <p role="alert">{error}</p> : windows.length > 0 ? (
        <div className="utility-verdict is-reject">
          <strong>{windows.length} mutual overlap window(s) found</strong>
          {windows.map((w, idx) => (
            <div key={idx} style={{ marginTop: 6 }}>
              <div><strong>{w.durationHours} eligible hourly start time(s):</strong> {w.summaryLines.join(" · ")}</div>
              <button type="button" className="utility-chip" style={{ marginTop: 4 }} onClick={() => void copyWindow(w.summaryLines)}>Copy window</button>
            </div>
          ))}
        </div>
      ) : (
        <div className="utility-verdict is-fail"><strong>No mutual overlap within current availability hours.</strong></div>
      )}

      {rows.length > 0 && (
        <div className="utility-table-scroll" style={{ maxHeight: 260 }}>
          <table className="utility-table-compact">
            <thead>
              <tr><th>UTC</th>{members.map(m => <th key={m.id}>{m.label}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.utcHour} className={row.allAvailable ? "is-true" : undefined}>
                  <td>{String(row.utcHour).padStart(2, "0")}:00</td>
                  {row.cells.map(c => (
                    <td key={c.participantId} style={{ opacity: c.available ? 1 : 0.45 }}>
                      {c.weekday} {c.localLabel}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {copied && <p role="status">{copied}</p>}
    </div>
  );
}
