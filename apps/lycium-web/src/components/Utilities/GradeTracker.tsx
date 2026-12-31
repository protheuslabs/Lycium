"use client";

import { useEffect, useState } from "react";
import { GraduationCap, Pencil, Trash2 } from "lucide-react";
import { DEFAULT_GRADE_TRACKER, LETTER_GRADES, addTrackedCourse, archiveGradeTerm, cumulativeGradeGpa, historicalTermGpa, normalizeGradeTracker, removeGradeTerm, reopenGradeTerm, removeTrackedCourse, termCredits, termGpa, updateTrackedCourse } from "./gradeTrackerModel";
import type { GradeTrackerData, TrackedCourse } from "./gradeTrackerModel";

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
  const [editCourse, setEditCourse] = useState<TrackedCourse | null>(null);
  const [editCredits, setEditCredits] = useState("");
  useEffect(() => { setData(readData()); setLoaded(true); }, []);
  useEffect(() => { if (loaded) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { setError("Could not save to this browser's local storage."); } } }, [data, loaded]);
  useEffect(() => { const sync = (event: StorageEvent) => { if (event.key === STORAGE_KEY) setData(readData()); }; window.addEventListener("storage", sync); return () => window.removeEventListener("storage", sync); }, []);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError("");
    try { const next = addTrackedCourse(data, { id: newId(), name, credits: Number(credits), grade }); setData(next); setName(""); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Check course details."); }
  };
  const gpa = termGpa(data), cumulativeGpa = cumulativeGradeGpa(data);
  const archiveCurrentTerm = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError("");
    try { const next = archiveGradeTerm(data, { id: newId(), name: termName, courses: [] }); setData(next); setTermName(""); setEditCourse(null); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Check the semester name and courses."); }
  };

  return <section className="grade-tracker" aria-label="Grade Tracker" aria-busy={!loaded}>
    <header><div><span><GraduationCap size={18} aria-hidden="true"/> Semester gradebook</span><p>Track courses by term, review your semester history, and see a credit-weighted cumulative GPA.</p></div></header>
    <div className="grade-tracker-summary"><div><span>Current term GPA</span><strong>{gpa === null ? "—" : gpa.toFixed(2)}</strong></div><div><span>Cumulative GPA</span><strong>{cumulativeGpa === null ? "—" : cumulativeGpa.toFixed(2)}</strong></div><div><span>Current courses</span><strong>{data.courses.length}</strong></div><div><span>Current credits</span><strong>{termCredits(data)}</strong></div><label>Grade scale<select aria-label="Grade scale" value={data.scale} onChange={event => { const scale = event.target.value; setData(current => normalizeGradeTracker({ ...current, scale })); }}><option value="4.0">4.0</option><option value="4.3">4.3</option><option value="5.0">5.0</option></select></label></div>
    <form className="grade-tracker-add" onSubmit={submit}>
      <label>Course<input aria-label="Course name" value={name} onChange={event => setName(event.target.value)} placeholder="General Chemistry I" required maxLength={100}/></label>
      <label>Credits<input aria-label="Course credits" type="number" min="0.1" max="99" step="0.1" value={credits} onChange={event => setCredits(event.target.value)} required/></label>
      <label>Grade<select aria-label="Course grade" value={grade} onChange={event => setGrade(event.target.value)}>{LETTER_GRADES.map(item => <option key={item}>{item}</option>)}</select></label>
      <button type="submit" disabled={!loaded}>Add course</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {!loaded ? <p role="status">Loading your gradebook…</p> : data.courses.length === 0 ? <div className="grade-tracker-empty"><GraduationCap size={20}/><p>No courses yet. Add a course to calculate your term GPA.</p></div> : <div className="grade-tracker-table-wrap"><table className="grade-tracker-table"><thead><tr><th scope="col">Course</th><th scope="col">Credits</th><th scope="col">Grade</th><th scope="col">Quality points</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead><tbody>{data.courses.map(course => <tr key={course.id}><th scope="row">{course.name}</th><td>{course.credits}</td><td><select aria-label={`${course.name} grade`} value={course.grade} onChange={event => { const grade = event.target.value; setData(current => updateTrackedCourse(current, course.id, { grade })); }}>{LETTER_GRADES.map(item => <option key={item}>{item}</option>)}</select></td><td>{(Number(termGpa({ ...data, courses: [course] })) * course.credits).toFixed(2)}</td><td><button type="button" aria-label={`Edit ${course.name}`} onClick={() => { setEditCourse(course); setEditCredits(String(course.credits)); setError(""); }}><Pencil size={15} aria-hidden="true"/></button><button type="button" aria-label={`Remove ${course.name}`} onClick={() => { if (editCourse?.id === course.id) setEditCourse(null); setData(current => removeTrackedCourse(current, course.id)); }}><Trash2 size={15} aria-hidden="true"/></button></td></tr>)}</tbody></table></div>}
    {editCourse && <form className="grade-tracker-add" onSubmit={event => {
      event.preventDefault(); setError("");
      try { setData(updateTrackedCourse(data, editCourse.id, { name: editCourse.name, credits: Number(editCredits) })); setEditCourse(null); }
      catch (cause) { setError(cause instanceof Error ? cause.message : "Check course details."); }
    }}><label>Correct course name<input aria-label="Edit course name" maxLength={100} required value={editCourse.name} onChange={event => setEditCourse({...editCourse,name:event.target.value})}/></label><label>Correct credits<input aria-label="Edit course credits" type="number" min="0.1" max="99" step="0.1" required value={editCredits} onChange={event => setEditCredits(event.target.value)}/></label><button type="submit">Save course</button><button type="button" onClick={() => { setEditCourse(null); setError(""); }}>Cancel</button></form>}
    {data.courses.length > 0 && <form className="grade-tracker-archive" onSubmit={archiveCurrentTerm}><label>Save these courses to semester history<input aria-label="Semester name" value={termName} onChange={event => setTermName(event.target.value)} placeholder="Fall 2026" required maxLength={80}/></label><button type="submit" disabled={!loaded}>Save semester</button></form>}
    {data.terms.length > 0 && <section className="grade-tracker-history" aria-label="Semester history"><header><h2>Semester history</h2><span>{data.terms.length} {data.terms.length === 1 ? "term" : "terms"}</span></header>{data.terms.map(term => <details className="grade-tracker-term" key={term.id}><summary><strong>{term.name}</strong><span>{term.courses.length} courses</span><span>{termCredits({ scale: data.scale, courses: term.courses, terms: [] })} credits</span><b>GPA {historicalTermGpa(term, data.scale)?.toFixed(2) ?? "—"}</b><button type="button" aria-label={`Remove ${term.name}`} onClick={event => { event.preventDefault(); event.stopPropagation(); if (window.confirm(`Remove ${term.name} from semester history?`)) setData(current => removeGradeTerm(current, term.id)); }}>Remove</button></summary><button className="utility-chip" type="button" disabled={data.courses.length > 0} onClick={() => { setData(reopenGradeTerm(data,term.id)); setTermName(term.name); setEditCourse(null); setError(""); }}>Reopen {term.name} for editing</button>{data.courses.length > 0 && <p>Save the current semester before reopening this one.</p>}<ul>{term.courses.map(course => <li key={course.id}><span>{course.name}</span><span>{course.credits} cr · {course.grade}</span></li>)}</ul></details>)}</section>}
    <footer>Saved on this device. Cumulative GPA weights every recorded course by its credits. For a quick one-time calculation, use GPA Calculator.</footer>
  </section>;
}
