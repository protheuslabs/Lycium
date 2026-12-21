"use client";

import { useEffect, useState } from "react";
import { Download, GraduationCap, Trash2 } from "lucide-react";
import { DEFAULT_GRADE_TRACKER, LETTER_GRADES, addTrackedCourse, archiveGradeTerm, cumulativeGradeGpa, historicalTermGpa, normalizeGradeTracker, removeGradeTerm, removeTrackedCourse, termCredits, termGpa, updateTrackedCourse } from "./gradeTrackerModel";
import type { GradeTrackerData } from "./gradeTrackerModel";

const STORAGE_KEY = "lycium-grade-tracker-v1";
function readData(): GradeTrackerData {
  try { return normalizeGradeTracker(JSON.parse(localStorage.getItem(STORAGE_KEY) || "null")); } catch { return DEFAULT_GRADE_TRACKER; }
}
function newId() { return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`; }

export function GradeTrackerUtility() {
  const [data, setData] = useState(DEFAULT_GRADE_TRACKER);
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState("");
  const [credits, setCredits] = useState("3");
  const [grade, setGrade] = useState("A");
  const [termName, setTermName] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { setData(readData()); setLoaded(true); }, []);
  useEffect(() => { if (loaded) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { setError("Could not save to this browser's local storage."); } } }, [data, loaded]);
  useEffect(() => { const sync = (event: StorageEvent) => { if (event.key === STORAGE_KEY) setData(readData()); }; window.addEventListener("storage", sync); return () => window.removeEventListener("storage", sync); }, []);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError("");
    try { setData(current => addTrackedCourse(current, { id: newId(), name, credits: Number(credits), grade })); setName(""); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Check course details."); }
  };
  const gpa = termGpa(data), cumulativeGpa = cumulativeGradeGpa(data);
  const archiveCurrentTerm = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError("");
    try { setData(current => archiveGradeTerm(current, { id: newId(), name: termName, courses: [] })); setTermName(""); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Check the semester name and courses."); }
  };
  const exportCsv = () => {
    const quote = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
    const rows: (string | number)[][] = [["Term", "Course", "Credits", "Grade"]];
    if (data.courses.length) rows.push(...data.courses.map(course => ["Current term", course.name, course.credits, course.grade]));
    data.terms.forEach(term => rows.push(...term.courses.map(course => [term.name, course.name, course.credits, course.grade])));
    const blob = new Blob([rows.map(row => row.map(quote).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob), link = document.createElement("a"); link.href = url; link.download = "grade-tracker.csv"; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return <section className="grade-tracker" aria-label="Grade Tracker" aria-busy={!loaded}>
    <header className="grade-tracker-heading"><div><span><GraduationCap size={18} aria-hidden="true"/> Semester gradebook</span><p>Track courses by term, review your semester history, and see a credit-weighted cumulative GPA.</p></div><button type="button" className="utility-chip" disabled={!data.courses.length && !data.terms.length} onClick={exportCsv}><Download size={14}/> Export CSV</button></header>
    <div className="grade-tracker-summary"><div><span>Current term GPA</span><strong>{gpa === null ? "—" : gpa.toFixed(2)}</strong></div><div><span>Cumulative GPA</span><strong>{cumulativeGpa === null ? "—" : cumulativeGpa.toFixed(2)}</strong></div><div><span>Current courses</span><strong>{data.courses.length}</strong></div><div><span>Current credits</span><strong>{termCredits(data)}</strong></div><label>Grade scale<select aria-label="Grade scale" value={data.scale} onChange={event => setData(current => normalizeGradeTracker({ ...current, scale: event.target.value }))}><option value="4.0">4.0</option><option value="4.3">4.3</option><option value="5.0">5.0</option></select></label></div>
    <form className="grade-tracker-add" onSubmit={submit}>
      <label>Course<input aria-label="Course name" value={name} onChange={event => setName(event.target.value)} placeholder="General Chemistry I" required maxLength={100}/></label>
      <label>Credits<input aria-label="Course credits" type="number" min="0.1" max="99" step="0.1" value={credits} onChange={event => setCredits(event.target.value)} required/></label>
      <label>Grade<select aria-label="Course grade" value={grade} onChange={event => setGrade(event.target.value)}>{LETTER_GRADES.map(item => <option key={item}>{item}</option>)}</select></label>
      <button type="submit">Add course</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {!loaded ? <p role="status">Loading your gradebook…</p> : data.courses.length === 0 ? <div className="grade-tracker-empty"><GraduationCap size={20}/><p>No courses yet. Add a course to calculate your term GPA.</p></div> : <div className="grade-tracker-table-wrap"><table className="grade-tracker-table"><thead><tr><th scope="col">Course</th><th scope="col">Credits</th><th scope="col">Grade</th><th scope="col">Quality points</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead><tbody>{data.courses.map(course => <tr key={course.id}><th scope="row">{course.name}</th><td>{course.credits}</td><td><select aria-label={`${course.name} grade`} value={course.grade} onChange={event => setData(current => updateTrackedCourse(current, course.id, { grade: event.target.value }))}>{LETTER_GRADES.map(item => <option key={item}>{item}</option>)}</select></td><td>{(Number(termGpa({ ...data, courses: [course] })) * course.credits).toFixed(2)}</td><td><button type="button" aria-label={`Remove ${course.name}`} onClick={() => setData(current => removeTrackedCourse(current, course.id))}><Trash2 size={15} aria-hidden="true"/></button></td></tr>)}</tbody></table></div>}
    {data.courses.length > 0 && <form className="grade-tracker-archive" onSubmit={archiveCurrentTerm}><label>Save these courses to semester history<input aria-label="Semester name" value={termName} onChange={event => setTermName(event.target.value)} placeholder="Fall 2026" required maxLength={80}/></label><button type="submit">Save semester</button></form>}
    {data.terms.length > 0 && <section className="grade-tracker-history" aria-label="Semester history"><header><h2>Semester history</h2><span>{data.terms.length} {data.terms.length === 1 ? "term" : "terms"}</span></header>{data.terms.map(term => <details className="grade-tracker-term" key={term.id}><summary><strong>{term.name}</strong><span>{term.courses.length} courses</span><span>{termCredits({ scale: data.scale, courses: term.courses, terms: [] })} credits</span><b>GPA {historicalTermGpa(term, data.scale)?.toFixed(2) ?? "—"}</b><button type="button" aria-label={`Remove ${term.name}`} onClick={event => { event.preventDefault(); event.stopPropagation(); if (window.confirm(`Remove ${term.name} from semester history?`)) setData(current => removeGradeTerm(current, term.id)); }}>Remove</button></summary><ul>{term.courses.map(course => <li key={course.id}><span>{course.name}</span><span>{course.credits} cr · {course.grade}</span></li>)}</ul></details>)}</section>}
    <footer>Saved on this device. Cumulative GPA weights every recorded course by its credits. For a quick one-time calculation, use GPA Calculator.</footer>
  </section>;
}
