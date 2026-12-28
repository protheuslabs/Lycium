"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarPlus, Download, FileUp } from "lucide-react";
import { buildSyllabusIcs, extractSyllabusSchedule, validSyllabusItem, type SyllabusItem } from "./syllabusExtractorModel";
import "./studentUtilities.css";
import "./syllabusExtractorRefinements.css";

const SAMPLE_SYLLABUS = `Sep 14 - Quiz 1: Atomic structure (10%)
Oct 09: Midterm Exam - Bonding & Thermodynamics (25%)
Nov 04 - Lab Report 2 due (15%)
Nov 18: Midterm Exam 2 - Kinetics & Equilibrium (25%)
Dec 12: Final Exam comprehensive (25%)`;

type EditableSyllabusRow = SyllabusItem & {
  id: string;
  selected: boolean;
};

export function SyllabusExtractorUtility() {
  const [courseName, setCourseName] = useState("CHEM 101");
  const [defaultYear, setDefaultYear] = useState(String(new Date().getFullYear()));
  const [rawText, setRawText] = useState(SAMPLE_SYLLABUS);
  const [rows, setRows] = useState<EditableSyllabusRow[]>([]);
  const [status, setStatus] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [manualTitle, setManualTitle] = useState("");
  const [manualDate, setManualDate] = useState("");
  const [manualKind, setManualKind] = useState<SyllabusItem["kind"]>("deadline");

  const summary = useMemo(
    () => extractSyllabusSchedule(rawText, Number(defaultYear) || new Date().getFullYear()),
    [rawText, defaultYear],
  );

  useEffect(() => {
    setRows((current) => {
      const previous = new Map(current.filter((row) => !row.id.startsWith("manual-")).map((row) => [row.id, row]));
      const parsed = summary.items.map((item, idx) => {
        const id = `${item.dateIso}-${idx}-${item.title.slice(0, 12)}`;
        const old = previous.get(id);
        return { ...item, ...old, id, selected: old?.selected ?? true };
      });
      return [...parsed, ...current.filter((row) => row.id.startsWith("manual-"))];
    });
  }, [summary.items]);

  const selectedRows = useMemo(() => rows.filter((r) => r.selected), [rows]);
  const invalidSelected = selectedRows.some(row => !validSyllabusItem(row));

  const handlePdfUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setPdfBusy(true);
    setStatus("Extracting text from syllabus PDF…");
    try {
      const pdfjs = await import("pdfjs-dist/build/pdf.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      const data = new Uint8Array(await file.arrayBuffer());
      const doc = await pdfjs.getDocument({ data }).promise;
      const pages: string[] = [];
      for (let i = 1; i <= doc.numPages; i += 1) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        const text = content.items
          .map((item) => ("str" in item ? item.str : ""))
          .join(" ");
        pages.push(text);
      }
      setRawText(pages.join("\n"));
      setStatus(`Extracted text from ${doc.numPages} PDF page(s).`);
    } catch {
      setStatus("Could not extract text from that PDF file.");
    } finally {
      setPdfBusy(false);
      event.target.value = "";
    }
  };

  const updateRow = (id: string, patch: Partial<EditableSyllabusRow>) => {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const addManualMilestone = (event: React.FormEvent) => {
    event.preventDefault();
    if (!manualTitle.trim() || !manualDate) {
      setStatus("Enter a title and date for the manual milestone.");
      return;
    }
    const manual: EditableSyllabusRow = {
      id: `manual-${crypto.randomUUID()}`,
      title: manualTitle.trim(),
      dateIso: manualDate,
      kind: manualKind,
      weightPercent: null,
      sourceLine: "Manually added milestone",
      selected: true,
    };
    setRows((current) => [...current, manual]);
    setManualTitle("");
    setStatus("Manual milestone added to the export and calendar handoffs.");
  };

  const exportIcs = () => {
    if (!selectedRows.length || invalidSelected) return;
    const ics = buildSyllabusIcs(selectedRows, courseName.trim() || "Course");
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(courseName.trim() || "syllabus").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus(`Downloaded calendar file with ${selectedRows.length} event(s).`);
  };

  const pushToExamCountdown = () => {
    if (invalidSelected) return;
    const exams = selectedRows.filter((item) => item.kind === "exam");
    if (!exams.length) {
      setStatus("No selected exams found.");
      return;
    }
    try {
      const existing = JSON.parse(localStorage.getItem("lycium-exam-countdowns-v1") || '{"exams":[]}');
      const list = Array.isArray(existing.exams) ? existing.exams : [];
      const prefix = courseName.trim() ? `${courseName.trim()}: ` : "";
      const seen = new Set(
        list.map((e: { title?: string; startsAt?: string }) => `${(e.title ?? "").toLowerCase()}::${(e.startsAt ?? "").slice(0, 10)}`),
      );
      const added = exams
        .filter((item) => !seen.has(`${prefix}${item.title}`.toLowerCase() + `::${item.dateIso}`))
        .map((item) => ({
          id: crypto.randomUUID(),
          title: `${prefix}${item.title}`,
          startsAt: item.dateIso,
          createdAt: Date.now(),
        }));
      localStorage.setItem("lycium-exam-countdowns-v1", JSON.stringify({ exams: [...list, ...added] }));
      const skipped = exams.length - added.length;
      setStatus(`Added ${added.length} exam(s) to Exam Countdown${skipped ? ` (${skipped} duplicate skipped)` : ""}.`);
    } catch {
      setStatus("Could not write to local browser storage.");
    }
  };

  const pushToAcademicPlanner = () => {
    if (!selectedRows.length || invalidSelected) return;
    try {
      const existing = JSON.parse(localStorage.getItem("lycium-academic-planner-v1") || '{"events":[]}');
      const events = Array.isArray(existing.events) ? existing.events : [];
      const seen = new Set(
        events.map((e: { title?: string; date?: string }) => `${(e.title ?? "").toLowerCase()}::${e.date ?? ""}`),
      );
      const added = selectedRows
        .filter((item) => !seen.has(`${item.title.toLowerCase()}::${item.dateIso}`))
        .map((item) => ({
          id: crypto.randomUUID(),
          title: item.title,
          course: courseName.trim(),
          date: item.dateIso,
          startMinute: null,
          endMinute: null,
          kind: item.kind === "study" ? "study" : "deadline",
        }));
      localStorage.setItem("lycium-academic-planner-v1", JSON.stringify({ ...existing, events: [...events, ...added] }));
      const skipped = selectedRows.length - added.length;
      setStatus(`Added ${added.length} milestone(s) to Academic Planner${skipped ? ` (${skipped} duplicate skipped)` : ""}.`);
    } catch {
      setStatus("Could not write to local browser storage.");
    }
  };

  return (
    <div className="utility-chemistry">
      <div className="utility-subgrid">
        <label className="utility-chem-field">
          <span>Course name</span>
          <input value={courseName} onChange={(e) => setCourseName(e.target.value)} placeholder="e.g. CHEM 101" />
        </label>
        <label className="utility-chem-field">
          <span>Academic year (for dates without year)</span>
          <input inputMode="numeric" value={defaultYear} onChange={(e) => setDefaultYear(e.target.value)} />
        </label>
      </div>

      <div className="utility-actions-row">
        <label className="utility-secondary-btn" style={{ cursor: "pointer" }}>
          <FileUp size={15} /> {pdfBusy ? "Extracting PDF…" : "Upload syllabus PDF"}
          <input type="file" accept=".pdf,application/pdf" hidden disabled={pdfBusy} onChange={(e) => void handlePdfUpload(e)} />
        </label>
      </div>

      <label className="utility-chem-field">
        <span>Paste syllabus schedule lines</span>
        <textarea rows={6} value={rawText} onChange={(e) => setRawText(e.target.value)} />
      </label>

      {summary.items.length === 0 && rawText.trim().length > 0 && (
        <p className="utility-note" role="status">
          No dated items detected yet. Check date formatting or add dates manually below.
        </p>
      )}

      {rows.length > 0 && (
        <div className="utility-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Use</th>
                <th>Date</th>
                <th>Type</th>
                <th>Title</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Select ${row.title}`}
                      checked={row.selected}
                      onChange={(e) => updateRow(row.id, { selected: e.target.checked })}
                    />
                  </td>
                  <td>
                    <input
                      type="date"
                      aria-label={`Date for ${row.title}`}
                      value={row.dateIso}
                      onChange={(e) => updateRow(row.id, { dateIso: e.target.value })}
                    />
                  </td>
                  <td>
                    <select
                      aria-label={`Kind for ${row.title}`}
                      value={row.kind}
                      onChange={(e) => updateRow(row.id, { kind: e.target.value as SyllabusItem["kind"] })}
                    >
                      <option value="deadline">Assignment / deadline</option>
                      <option value="exam">Exam</option>
                      <option value="study">Study</option>
                    </select>
                  </td>
                  <td>
                    <input
                      aria-label={`Title for ${row.title}`}
                      value={row.title}
                      onChange={(e) => updateRow(row.id, { title: e.target.value })}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <section className="syllabus-summary" aria-label="Schedule summary">
        <div><span>Events</span><strong>{rows.length}</strong></div>
        <div><span>Selected</span><strong>{selectedRows.length}</strong></div>
        <div><span>Selected grade weight</span><strong>{selectedRows.reduce((sum, item) => sum + (item.weightPercent ?? 0), 0).toFixed(1)}%</strong></div>
      </section>

      <form className="syllabus-manual-form" onSubmit={addManualMilestone}>
        <strong>Add missed milestone</strong>
        <label className="utility-chem-field"><span>Title</span><input aria-label="Manual milestone title" value={manualTitle} onChange={(event) => setManualTitle(event.target.value)} placeholder="e.g. Project proposal" /></label>
        <label className="utility-chem-field"><span>Date</span><input type="date" aria-label="Manual milestone date" value={manualDate} onChange={(event) => setManualDate(event.target.value)} /></label>
        <label className="utility-chem-field"><span>Type</span><select aria-label="Manual milestone type" value={manualKind} onChange={(event) => setManualKind(event.target.value as SyllabusItem["kind"])}><option value="deadline">Assignment / deadline</option><option value="exam">Exam</option><option value="study">Study</option></select></label>
        <button type="submit" className="utility-secondary-btn"><CalendarPlus size={14} /> Add milestone</button>
      </form>

      {invalidSelected && <p role="alert">Give each selected milestone a valid date and title before exporting.</p>}
      <div className="utility-actions-row">
        <button type="button" className="utility-primary-btn" onClick={exportIcs} disabled={!selectedRows.length || invalidSelected}>
          <Download size={15} /> Export .ics ({selectedRows.length})
        </button>
        <button type="button" className="utility-secondary-btn" onClick={pushToAcademicPlanner} disabled={!selectedRows.length || invalidSelected}>
          <CalendarPlus size={15} /> Add to Academic Planner
        </button>
        <button type="button" className="utility-secondary-btn" onClick={pushToExamCountdown} disabled={invalidSelected || !selectedRows.some((r) => r.kind === "exam")}>
          <CalendarPlus size={15} /> Add Exams to Countdown
        </button>
      </div>

      {status && <p className="utility-status" role="status">{status}</p>}
    </div>
  );
}
