"use client";

import { useMemo, useState } from "react";
import { CalendarPlus, Download } from "lucide-react";
import { buildSyllabusIcs, extractSyllabusSchedule } from "./syllabusExtractorModel";
import "./studentUtilities.css";

const SAMPLE_SYLLABUS = `Sep 14 - Quiz 1: Atomic structure (10%)
Oct 09: Midterm Exam - Bonding & Thermodynamics (25%)
Nov 04 - Lab Report 2 due (15%)
Nov 18: Midterm Exam 2 - Kinetics & Equilibrium (25%)
Dec 12: Final Exam comprehensive (25%)`;

export function SyllabusExtractorUtility() {
  const [courseName, setCourseName] = useState("CHEM 101");
  const [defaultYear, setDefaultYear] = useState(String(new Date().getFullYear()));
  const [rawText, setRawText] = useState(SAMPLE_SYLLABUS);
  const [status, setStatus] = useState("");

  const summary = useMemo(
    () => extractSyllabusSchedule(rawText, Number(defaultYear) || new Date().getFullYear()),
    [rawText, defaultYear],
  );

  const exportIcs = () => {
    if (!summary.items.length) return;
    const ics = buildSyllabusIcs(summary.items, courseName.trim() || "Course");
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(courseName.trim() || "syllabus").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus(`Downloaded calendar file with ${summary.items.length} events.`);
  };

  const pushToExamCountdown = () => {
    const exams = summary.items.filter(item => item.kind === "exam");
    if (!exams.length) { setStatus("No exams found in parsed rows."); return; }
    try {
      const existing = JSON.parse(localStorage.getItem("lycium-exam-countdowns-v1") || '{"exams":[]}');
      const list = Array.isArray(existing.exams) ? existing.exams : [];
      const prefix = courseName.trim() ? `${courseName.trim()}: ` : "";
      const added = exams.map(item => ({
        id: crypto.randomUUID(),
        title: `${prefix}${item.title}`,
        startsAt: `${item.dateIso}T09:00:00`,
        createdAt: Date.now(),
      }));
      localStorage.setItem("lycium-exam-countdowns-v1", JSON.stringify({ exams: [...list, ...added] }));
      setStatus(`Added ${added.length} exam(s) to Exam Countdown.`);
    } catch {
      setStatus("Could not write to local browser storage.");
    }
  };

  const pushToAcademicPlanner = () => {
    if (!summary.items.length) return;
    try {
      const existing = JSON.parse(localStorage.getItem("lycium-academic-planner-v1") || '{"events":[]}');
      const events = Array.isArray(existing.events) ? existing.events : [];
      const added = summary.items.map(item => ({
        id: crypto.randomUUID(),
        title: item.title,
        course: courseName.trim(),
        date: item.dateIso,
        startMinute: null,
        endMinute: null,
        kind: item.kind === "study" ? "study" : "deadline",
      }));
      localStorage.setItem("lycium-academic-planner-v1", JSON.stringify({ ...existing, events: [...events, ...added] }));
      setStatus(`Added ${added.length} milestone(s) to Academic Planner.`);
    } catch {
      setStatus("Could not write to local browser storage.");
    }
  };

  return (
    <div className="utility-chemistry">
      <div className="utility-subgrid">
        <label className="utility-chem-field">
          <span>Course name</span>
          <input value={courseName} onChange={e => setCourseName(e.target.value)} placeholder="e.g. CHEM 101" />
        </label>
        <label className="utility-chem-field">
          <span>Academic year (for dates without year)</span>
          <input inputMode="numeric" value={defaultYear} onChange={e => setDefaultYear(e.target.value)} />
        </label>
      </div>

      <label className="utility-chem-field">
        <span>Paste syllabus lines with dates &amp; weights</span>
        <textarea aria-label="Syllabus text" rows={5} value={rawText} onChange={e => setRawText(e.target.value)} />
      </label>

      <div className="utility-data-results">
        <div><span>Milestones extracted</span><strong><output aria-live="polite">{summary.items.length}</output></strong></div>
        <div><span>Total parsed grade weight</span><strong>{summary.totalWeightPercent}%</strong></div>
      </div>

      {summary.items.length > 0 && (
        <>
          <div className="utility-table-scroll">
            <table className="utility-table-compact">
              <thead>
                <tr><th>Date</th><th>Milestone</th><th>Type</th><th>Weight</th></tr>
              </thead>
              <tbody>
                {summary.items.map(item => (
                  <tr key={item.id}>
                    <td>{item.dateIso}</td>
                    <td>{item.title}</td>
                    <td>{item.kind}</td>
                    <td>{item.weightPercent !== null ? `${item.weightPercent}%` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="utility-row-actions">
            <button type="button" className="utility-chem-action" onClick={exportIcs}><Download size={14} /> Export .ics</button>
            <button type="button" className="utility-chem-action" onClick={pushToAcademicPlanner}><CalendarPlus size={14} /> Add to Academic Planner</button>
            <button type="button" className="utility-chem-action" onClick={pushToExamCountdown}><CalendarPlus size={14} /> Add exams to Countdown</button>
          </div>
        </>
      )}

      {status && <p role="status">{status}</p>}
    </div>
  );
}
