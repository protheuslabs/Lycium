"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Flag, Pencil, Plus, Trash2 } from "lucide-react";
import { addGoalMilestone, addStudyGoal, DEFAULT_STUDY_GOALS, editStudyGoal, isStudyGoalComplete, removeGoalMilestone, removeStudyGoal, setStudyGoalProgressInput, studyGoalProgress, toggleGoalMilestone } from "./goalModel";
import { restoreBusinessRecord } from "./dec30BusinessModel";
import type { StudyGoal, StudyGoalData } from "./goalModel";
import "./studyTrackerRefinements.css";

const STORAGE_KEY = "lycium-study-goals-v1";
function readGoals(): StudyGoalData {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as Partial<StudyGoalData> | null;
    if (!value || !Array.isArray(value.goals)) return DEFAULT_STUDY_GOALS;
    return { goals: value.goals.filter(goal => goal && typeof goal.id === "string" && typeof goal.title === "string" && Number.isFinite(goal.current) && Number.isFinite(goal.target) && typeof goal.unit === "string" && typeof goal.dueDate === "string" && Number.isFinite(goal.createdAt)) };
  } catch { return DEFAULT_STUDY_GOALS; }
}
function todayKey() { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; }

function GoalEditor({ goal, save, cancel }: { goal: StudyGoal; save: (fields: Pick<StudyGoal, "title" | "target" | "unit" | "dueDate">) => void; cancel: () => void }) {
  const [title, setTitle] = useState(goal.title);
  const [target, setTarget] = useState(String(goal.target));
  const [unit, setUnit] = useState(goal.unit);
  const [dueDate, setDueDate] = useState(goal.dueDate);
  return <form className="study-tracker-edit" onSubmit={event => {
    event.preventDefault();
    if (title.trim() && unit.trim() && Number.isFinite(Number(target)) && Number(target) > 0) save({ title, target: Number(target), unit, dueDate });
  }}>
    <label>Goal title<input value={title} onChange={event => setTitle(event.target.value)} required maxLength={100}/></label>
    <label>Target<input type="number" min="0.1" step="any" value={target} onChange={event => setTarget(event.target.value)} required/></label>
    <label>Unit<input value={unit} onChange={event => setUnit(event.target.value)} required maxLength={30}/></label>
    <label>Due date<input type="date" value={dueDate} onChange={event => setDueDate(event.target.value)}/></label>
    <div><button type="submit">Save goal</button><button type="button" onClick={cancel}>Cancel</button></div>
  </form>;
}

export function GoalTrackerUtility() {
  const [data, setData] = useState<StudyGoalData>(DEFAULT_STUDY_GOALS);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState<"All" | "Active" | "Complete">("All");
  const [removed, setRemoved] = useState<{ item: StudyGoal; index: number } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [title, setTitle] = useState(""); const [target, setTarget] = useState("10"); const [unit, setUnit] = useState("sessions"); const [dueDate, setDueDate] = useState("");
  useEffect(() => { setData(readGoals()); setLoaded(true); }, []);
  useEffect(() => { if (loaded) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* Keep this tab usable if storage is unavailable. */ } } }, [data, loaded]);
  useEffect(() => { const sync = (event: StorageEvent) => { if (event.key === STORAGE_KEY) { setData(readGoals()); setRemoved(null); } }; window.addEventListener("storage", sync); return () => window.removeEventListener("storage", sync); }, []);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = addStudyGoal(data, { id: crypto.randomUUID(), title, current: 0, target: Number(target), unit, dueDate, createdAt: Date.now() });
    if (next !== data) { setData(next); setTitle(""); setDueDate(""); }
  };

  const visibleGoals = data.goals.filter(goal => filter === "All" || (filter === "Complete" ? isStudyGoalComplete(goal) : !isStudyGoalComplete(goal)));
  return <section className="goal-tracker" aria-label="Goal Tracker" aria-busy={!loaded}>
    <header><div><span><Flag size={18}/> Measurable goals</span><p>Set an outcome, track your progress, and keep the next step clear.</p></div></header>
    <form className="goal-create" onSubmit={submit}>
      <label><span>Goal</span><input aria-label="Goal title" placeholder="Complete biology review" value={title} onChange={event => setTitle(event.target.value)} required maxLength={100}/></label>
      <label><span>Target</span><input aria-label="Goal target" type="number" min="0.1" step="any" value={target} onChange={event => setTarget(event.target.value)} required/></label>
      <label><span>Unit</span><input aria-label="Goal unit" placeholder="chapters" value={unit} onChange={event => setUnit(event.target.value)} required maxLength={30}/></label>
      <label><span>Due date (optional)</span><input aria-label="Goal due date" type="date" value={dueDate} onChange={event => setDueDate(event.target.value)}/></label>
      <button type="submit" disabled={!loaded}>Add goal</button>
    </form>
    {loaded && data.goals.length > 0 && <div className="utility-chip-row" role="group" aria-label="Filter goals by status">{(["All", "Active", "Complete"] as const).map(value => <button type="button" key={value} className="utility-chip" aria-pressed={filter === value} onClick={() => { setFilter(value); setEditing(null); }}>{value}</button>)}</div>}
    {removed && <button type="button" className="utility-chip" onClick={() => { setData(current => ({ goals: restoreBusinessRecord(current.goals, removed) })); setFilter("All"); setRemoved(null); }}>Undo deletion of {removed.item.title}</button>}
    {!loaded ? <p role="status">Loading your goals…</p> : data.goals.length === 0 ? <div className="goal-empty"><Flag size={20}/><p>No goals yet. Add a clear outcome you want to reach.</p></div> : <div className="goal-list" aria-live="polite">{visibleGoals.length === 0 && <p className="goal-empty">No {filter.toLowerCase()} goals.</p>}{visibleGoals.map(goal => {
      const complete = isStudyGoalComplete(goal); const progress = studyGoalProgress(goal); const overdue = !!goal.dueDate && goal.dueDate < todayKey() && !complete;
      return <article key={goal.id} className={`goal-card${complete ? " is-complete" : ""}`}><div className="goal-card-heading"><div><h3>{goal.title}</h3>{goal.dueDate && <p className={overdue ? "is-overdue" : ""}>{overdue ? "Past due · " : "Due "}{new Date(`${goal.dueDate}T12:00:00`).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}</p>}</div>{complete && <span className="goal-complete-label"><CheckCircle2 size={15}/> Complete</span>}<button type="button" aria-label={`Edit ${goal.title}`} onClick={() => setEditing(goal.id)}><Pencil size={15}/></button><button type="button" aria-label={`Delete ${goal.title}`} onClick={() => { setRemoved({ item: goal, index: data.goals.findIndex(item => item.id === goal.id) }); if (editing === goal.id) setEditing(null); setData(current => removeStudyGoal(current, goal.id)); }}><Trash2 size={15}/></button></div>
      {editing === goal.id && <GoalEditor key={goal.id} goal={goal} cancel={() => setEditing(null)} save={fields => { setData(current => editStudyGoal(current, goal.id, fields)); setEditing(null); }}/>}
      <div className="goal-progress-line"><progress aria-label={`${goal.title} progress`} max="100" value={progress}/><strong>{progress}%</strong></div><div className="goal-progress-controls"><label><span>Progress</span><input aria-label={`${goal.title} progress value`} type="number" min="0" max={goal.target} step="any" value={goal.current} onChange={event => setData(current => setStudyGoalProgressInput(current, goal.id, event.target.value))}/></label><span>of {goal.target} {goal.unit}</span></div><details className="goal-milestones"><summary>Milestones · {goal.milestones?.filter(item => item.complete).length ?? 0}/{goal.milestones?.length ?? 0} complete</summary><form onSubmit={event => { event.preventDefault(); const form = event.currentTarget; const value = (form.elements.namedItem("title") as HTMLInputElement).value; setData(current => addGoalMilestone(current, goal.id, value)); form.reset(); }}><label><span className="sr-only">Add milestone for {goal.title}</span><input aria-label={`New milestone for ${goal.title}`} name="title" required maxLength={80} placeholder="Add a milestone"/></label><button type="submit" aria-label={`Add milestone to ${goal.title}`}><Plus size={14}/></button></form><ul aria-label={`${goal.title} milestones`}>{goal.milestones?.map(item => <li key={item.id} className={item.complete ? "is-complete" : ""}><button type="button" aria-pressed={item.complete} aria-label={`${item.complete ? "Mark incomplete" : "Mark complete"} ${item.title}`} onClick={() => setData(current => toggleGoalMilestone(current, goal.id, item.id))}/><span>{item.title}</span><button type="button" aria-label={`Remove ${item.title}`} onClick={() => setData(current => removeGoalMilestone(current, goal.id, item.id))}>×</button></li>)}</ul></details></article>;
    })}</div>}
    <footer>Goals are saved on this device. Use Task Manager to organize the actions that move each goal forward; Pomodoro tracks focused study minutes.</footer>
  </section>;
}
