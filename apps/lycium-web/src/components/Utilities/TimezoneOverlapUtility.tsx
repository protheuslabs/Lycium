"use client";

import { UtilityDownloadButton, safeUtilityCsv } from "./UtilityDownloadButton";

import { useEffect, useMemo, useState } from "react";
import { Copy, Plus, RotateCcw, Trash2 } from "lucide-react";
import { COMMON_TIMEZONES, computeTimezoneOverlap, isValidTimeZone, type TimezoneParticipant } from "./timezoneOverlapModel";
import "./studentUtilities.css";
import "./timezoneOverlapRefinements.css";

const INITIAL_PEOPLE: TimezoneParticipant[] = [
  { id: "p1", label: "Alex (US West)", timeZone: "America/Los_Angeles", startHour: 9, endHour: 20 },
  { id: "p2", label: "Sam (US East)", timeZone: "America/New_York", startHour: 9, endHour: 20 },
  { id: "p3", label: "Mira (London)", timeZone: "Europe/London", startHour: 9, endHour: 21 },
];

export function TimezoneOverlapUtility() {
  const [dateIso, setDateIso] = useState(() => new Date().toISOString().slice(0, 10));
  const [members, setMembers] = useState<TimezoneParticipant[]>(INITIAL_PEOPLE);
  const [copied, setCopied] = useState("");
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []);

  const { rows, windows, error } = useMemo(() => {
    try {
      return { ...computeTimezoneOverlap(members, dateIso), error: "" };
    } catch (cause) {
      return { rows: [], windows: [], error: cause instanceof Error ? cause.message : "Check the meeting details." };
    }
  }, [members, dateIso]);

  const addMember = () => {
    if (members.length >= 6) return;
    setMembers(curr => [...curr, { id: crypto.randomUUID(), label: `Member ${curr.length + 1}`, timeZone: "Asia/Tokyo", startHour: 9, endHour: 21 }]);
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
      <div className="utility-row-actions"><UtilityDownloadButton label="Download participant settings" filename="meeting-participants.csv" text={members.length ? safeUtilityCsv([["Participant", "Time zone", "Start hour", "End hour", "Date (UTC)"], ...members.map(m => [m.label, m.timeZone, String(m.startHour), String(m.endHour), dateIso])]) : ""} type="text/csv;charset=utf-8"/></div>
      <div className="utility-row-actions">
        <label className="utility-chem-field" style={{ flex: "1 1 160px" }}>
          <span>Meeting date (UTC)</span>
          <input type="date" aria-label="Meeting date (UTC)" value={dateIso} onChange={e => setDateIso(e.target.value)} />
        </label>
        <button type="button" className="utility-chip" onClick={() => setDateIso(new Date().toISOString().slice(0, 10))}>Today (UTC)</button>
        <button type="button" disabled={!ready} className="utility-chip" onClick={() => setMembers(current => current.map(person => ({ ...person, startHour: 9, endHour: 17 })))}><RotateCcw size={14}/> Set all to 9–5</button>
        <button type="button" className="utility-chem-action" onClick={addMember} disabled={members.length >= 6}><Plus size={14} /> Add member</button>
      </div>

      <div className="timezone-members" aria-label="Meeting participants">
        {members.map(person => (
          <article key={person.id} className="timezone-participant">
            <header>
              <label className="timezone-field"><span>Participant</span><input aria-label={`Name for ${person.label}`} value={person.label} onChange={e => setMembers(curr => curr.map(m => (m.id === person.id ? { ...m, label: e.target.value } : m)))} /></label>
            {members.length > 2 && (
                <button type="button" className="timezone-remove" aria-label={`Remove ${person.label}`} onClick={() => setMembers(curr => curr.filter(m => m.id !== person.id))}><Trash2 size={14} /></button>
            )}
            </header>
            <label className="timezone-field"><span>IANA time zone</span><input type="text" list="lycium-timezone-options" spellCheck={false} aria-label={`Timezone for ${person.label}`} aria-invalid={!isValidTimeZone(person.timeZone)} value={person.timeZone} onChange={e => setMembers(curr => curr.map(m => (m.id === person.id ? { ...m, timeZone: e.target.value } : m)))} placeholder="Region/City" /></label>
            <div className="timezone-hours">
              <label className="timezone-field"><span>Available from (local)</span><input type="number" min={0} max={23} aria-label={`Availability start hour for ${person.label}`} value={Number.isNaN(person.startHour) ? "" : person.startHour} onChange={e => updateHour(person.id, "startHour", e.currentTarget.valueAsNumber)} /></label>
              <label className="timezone-field"><span>Available until (local)</span><input type="number" min={0} max={23} aria-label={`Availability end hour for ${person.label}`} value={Number.isNaN(person.endHour) ? "" : person.endHour} onChange={e => updateHour(person.id, "endHour", e.currentTarget.valueAsNumber)} /></label>
            </div>
          </article>
        ))}
      </div>
      <datalist id="lycium-timezone-options">{COMMON_TIMEZONES.map(tz => <option key={tz} value={tz} />)}</datalist>

      {error ? <p role="alert">{error}</p> : windows.length > 0 ? (
        <section className="timezone-overlap-summary" aria-label="Mutual availability results">
          <header><strong>{windows.length} mutual overlap window(s) found</strong><span>{dateIso} · UTC</span></header>
          {windows.map((w, idx) => (
            <div key={idx} className="timezone-window">
              <div><strong>{w.durationHours} eligible hourly start time(s)</strong><span>{w.summaryLines.join(" · ")}</span></div>
              <button type="button" className="utility-chip" onClick={() => void copyWindow(w.summaryLines)}><Copy size={13} /> Copy</button>
            </div>
          ))}
        </section>
      ) : (
        <div className="utility-verdict is-fail"><strong>No mutual overlap within current availability hours.</strong></div>
      )}

      {rows.length > 0 && (
        <div className="utility-table-scroll timezone-comparison-table" role="region" aria-label="Local time comparison table" tabIndex={0}>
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
