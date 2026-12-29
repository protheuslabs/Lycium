"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { CalendarDays, Check, CircleCheck, Columns3, LayoutGrid, ListTodo, Search, Trash2 } from "lucide-react";
import {
  addStudyChecklistItem,
  createStudyTask,
  createStudyTaskList,
  DEFAULT_STUDY_TASK_DATA,
  getStudyChecklistProgress,
  getStudyTaskQuadrant,
  moveStudyTask,
  normalizeStudyTaskData,
  removeStudyTask,
  removeStudyChecklistItem,
  recurrenceSpawnOnComplete,
  selectStudyTasks,
  toggleStudyChecklistItem,
} from "./studyTaskModel";
import type { StudyTask, StudyTaskData, StudyTaskRecurrence } from "./studyTaskModel";

const STORAGE_KEY = "lycium-study-tasks-v1";
type TaskView = "list" | "matrix" | "board";
type TaskStatus = "open" | "done" | "all";

function readStudyTasks(): StudyTaskData {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as Partial<StudyTaskData> | null;
    if (!parsed || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.lists)) return DEFAULT_STUDY_TASK_DATA;
    return normalizeStudyTaskData({ tasks: parsed.tasks, lists: parsed.lists.length ? parsed.lists : DEFAULT_STUDY_TASK_DATA.lists } as StudyTaskData);
  } catch {
    return DEFAULT_STUDY_TASK_DATA;
  }
}

function createId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function formatDueDate(value: string) {
  if (!value) return "";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function StudyTaskManagerUtility() {
  const [data, setData] = useState<StudyTaskData>(DEFAULT_STUDY_TASK_DATA);
  const [loaded, setLoaded] = useState(false);
  const [title, setTitle] = useState("");
  const [listName, setListName] = useState("");
  const [checklistDrafts, setChecklistDrafts] = useState<Record<string, string>>({});
  const [listFilter, setListFilter] = useState("all");
  const [taskListId, setTaskListId] = useState("inbox");
  const [status, setStatus] = useState<TaskStatus>("open");
  const [view, setView] = useState<TaskView>("list");
  const [query, setQuery] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState<StudyTask["priority"]>("medium");
  const [urgent, setUrgent] = useState(false);
  const [important, setImportant] = useState(false);
  const [recurrence, setRecurrence] = useState<StudyTaskRecurrence>("none");
  const [recurrenceInterval, setRecurrenceInterval] = useState("1");

  useEffect(() => {
    setData(readStudyTasks());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* Tasks remain available for this page when storage is unavailable. */ }
  }, [data, loaded]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) setData(readStudyTasks());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const visibleTasks = useMemo(() => selectStudyTasks(data, listFilter, status, query).sort((a, b) => {
    if (a.done !== b.done) return Number(a.done) - Number(b.done);
    if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    if (a.dueDate !== b.dueDate) return a.dueDate ? -1 : 1;
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    return priorityOrder[a.priority] - priorityOrder[b.priority] || b.createdAt - a.createdAt;
  }), [data, listFilter, status, query]);

  const [taskError, setTaskError] = useState("");
  const addTask = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!title.trim()) return;
    const selectedList = data.lists.some(list => list.id === taskListId) ? taskListId : data.lists[0]?.id ?? "inbox";
    const next = createStudyTask(data, { title, listId: selectedList, dueDate, priority, urgent, important }, createId(), Date.now(), recurrence === "none" ? undefined : { recurrence, recurrenceIntervalDays: recurrence === "custom" ? Number(recurrenceInterval) : undefined });
    if (next === data) { setTaskError("Enter a valid due date and repeat interval (1–180 days)."); return; }
    setData(next); setTaskError("");
    setTitle(""); setDueDate(""); setPriority("medium"); setUrgent(false); setImportant(false); setRecurrence("none"); setRecurrenceInterval("1");
  };

  const addList = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = createStudyTaskList(data, listName, createId());
    if (next !== data) {
      setData(next);
      const added = next.lists[next.lists.length - 1];
      setListFilter(added.id);
      setTaskListId(added.id);
    }
    setListName("");
  };

  const addChecklist = (event: FormEvent<HTMLFormElement>, taskId: string) => {
    event.preventDefault();
    const draft = checklistDrafts[taskId] || "";
    setData(current => addStudyChecklistItem(current, taskId, draft, createId()));
    setChecklistDrafts(current => ({ ...current, [taskId]: "" }));
  };

  const taskCard = (task: StudyTask, boardControls = false) => {
    const list = data.lists.find(item => item.id === task.listId)?.name ?? "Inbox";
    const progress = getStudyChecklistProgress(task);
    return <article className={`study-task-card${task.done ? " is-done" : ""}`} key={task.id}>
      <div className="study-task-main">
        <button type="button" className="study-task-complete" aria-label={`${task.done ? "Reopen" : "Complete"} ${task.title}`} aria-pressed={task.done} onClick={() => setData(current => recurrenceSpawnOnComplete(current, task.id))}>{task.done && <Check size={15}/>}</button>
        <div className="study-task-copy"><strong>{task.title}</strong><div className="study-task-meta"><span>{list}</span><span className={`study-task-priority priority-${task.priority}`}>{task.priority} priority</span>{task.dueDate && <span><CalendarDays size={13}/>{formatDueDate(task.dueDate)}</span>}{task.recurrence && task.recurrence !== "none" && <span>Repeats {task.recurrence === "custom" ? `every ${task.recurrenceIntervalDays ?? 1} days` : task.recurrence}</span>}</div></div>
        <button type="button" className="study-task-delete" aria-label={`Delete ${task.title}`} onClick={() => setData(current => removeStudyTask(current, task.id))}><Trash2 size={15}/></button>
      </div>
      {boardControls && <label className="study-task-stage-control"><span className="sr-only">Move {task.title}</span><select aria-label={`Move ${task.title}`} value={task.stage} onChange={event => { const stage = event.target.value as StudyTask["stage"]; setData(current => stage === "done" && !task.done ? recurrenceSpawnOnComplete(current, task.id) : moveStudyTask(current, task.id, stage)); }}><option value="todo">To do</option><option value="in-progress">In progress</option><option value="done">Done</option></select></label>}
      <details className="study-task-checklist"><summary>Checklist <span>{progress.done}/{progress.total}</span></summary>
        {task.checklist.map(item => <div key={item.id} style={{display:"flex",alignItems:"center",gap:8,margin:"8px 0"}}><label className={item.done ? "is-done" : ""} style={{display:"flex",alignItems:"center",gap:7,flex:1,minWidth:0,color:"var(--lycium-color-text)"}}><input type="checkbox" checked={item.done} onChange={() => setData(current => toggleStudyChecklistItem(current, task.id, item.id))}/><span style={{overflowWrap:"anywhere"}}>{item.title}</span></label><button type="button" className="study-task-delete" aria-label={`Remove checklist item ${item.title}`} onClick={() => setData(current => removeStudyChecklistItem(current, task.id, item.id))}><Trash2 size={14}/></button></div>)}
        <form onSubmit={event => addChecklist(event, task.id)}><input aria-label={`Add checklist item to ${task.title}`} placeholder="Add a checklist item" value={checklistDrafts[task.id] || ""} onChange={event => setChecklistDrafts(current => ({ ...current, [task.id]: event.target.value }))}/><button type="submit" aria-label={`Add checklist item to ${task.title}`}>Add</button></form>
      </details>
    </article>;
  };

  const quadrants = ["Do first", "Schedule", "Quick tasks", "Later"];
  const openTasks = visibleTasks.filter(task => !task.done);

  return <section className="study-task-manager" aria-label="Task Manager" aria-busy={!loaded}>
    <header className="study-task-header"><div><span><ListTodo size={18}/> Study tasks</span><p>Keep assignments, checklists, and everyday tasks in one place.</p></div><div className="study-task-view-switch" role="group" aria-label="Task view"><button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}><ListTodo size={15}/> List</button><button type="button" aria-pressed={view === "matrix"} onClick={() => setView("matrix")}><LayoutGrid size={15}/> Eisenhower</button><button type="button" aria-pressed={view === "board"} onClick={() => { setView("board"); setStatus("all"); }}><Columns3 size={15}/> Board</button></div></header>

    <form className="study-task-create" onSubmit={addTask}>
      <label><span>Task</span><input aria-label="Task title" placeholder="What needs to get done?" value={title} onChange={event => setTitle(event.target.value)} required/></label>
      <label><span>List</span><select aria-label="Task list" value={data.lists.some(list => list.id === taskListId) ? taskListId : data.lists[0]?.id ?? "inbox"} onChange={event => setTaskListId(event.target.value)}>{data.lists.map(list => <option value={list.id} key={list.id}>{list.name}</option>)}</select></label>
      <label><span>Due date</span><input aria-label="Task due date" type="date" required={recurrence !== "none"} value={dueDate} onChange={event => setDueDate(event.target.value)}/></label>
      <label><span>Priority</span><select aria-label="Task priority" value={priority} onChange={event => setPriority(event.target.value as StudyTask["priority"])}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></label>
      <label><span>Recurrence</span><select aria-label="Task recurrence" value={recurrence} onChange={event => setRecurrence(event.target.value as StudyTaskRecurrence)}><option value="none">One-off</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="custom">Custom (every N days)</option></select></label>
      {recurrence === "custom" && <label><span>Every N days</span><input aria-label="Custom recurrence interval (days)" required type="number" min="1" max="180" value={recurrenceInterval} onChange={event => setRecurrenceInterval(event.target.value)}/></label>}
      <div className="study-task-flags"><label><input type="checkbox" checked={urgent} onChange={event => setUrgent(event.target.checked)}/> Urgent</label><label><input type="checkbox" checked={important} onChange={event => setImportant(event.target.checked)}/> Important</label></div>
      <button type="submit">Add task</button>{taskError && <p role="alert">{taskError}</p>}
    </form>

    <div className="study-task-toolbar"><label className="study-task-search"><Search size={15}/><input aria-label="Search tasks" placeholder="Search tasks" value={query} onChange={event => setQuery(event.target.value)}/></label><label><span className="visually-hidden">Filter tasks</span><select aria-label="Task status" value={status} onChange={event => setStatus(event.target.value as TaskStatus)}><option value="open">Open</option><option value="done">Completed</option><option value="all">All tasks</option></select></label><label><span className="visually-hidden">Filter list</span><select aria-label="Filter by list" value={listFilter} onChange={event => setListFilter(event.target.value)}><option value="all">All lists</option>{data.lists.map(list => <option value={list.id} key={list.id}>{list.name}</option>)}</select></label></div>

    <div className="study-task-list-tools"><span>{openTasks.length} open · {data.tasks.filter(task => task.done).length} completed</span><form onSubmit={addList}><input aria-label="New list name" placeholder="New list name" value={listName} onChange={event => setListName(event.target.value)}/><button type="submit">Add list</button></form></div>

    {!loaded ? <p className="study-task-empty">Loading your tasks…</p> : view === "list" ? <div className="study-task-cards" aria-live="polite">{visibleTasks.map(task => taskCard(task))}{visibleTasks.length === 0 && <div className="study-task-empty"><CircleCheck size={20}/><p>{status === "open" ? "No open tasks in this view." : "No tasks match this view."}</p></div>}</div> : view === "matrix" ? <div className="study-task-matrix">{quadrants.map(quadrant => <section key={quadrant} aria-label={quadrant}><h3>{quadrant}</h3>{openTasks.filter(task => getStudyTaskQuadrant(task) === quadrant).map(task => taskCard(task))}{openTasks.every(task => getStudyTaskQuadrant(task) !== quadrant) && <p>No tasks here yet.</p>}</section>)}</div> : <div className="study-task-board" aria-label="Kanban board">{([ ["todo","To do"], ["in-progress","In progress"], ["done","Done"] ] as const).map(([stage,label]) => { const tasks = visibleTasks.filter(task => task.stage === stage); return <section key={stage} aria-label={label}><header><h3>{label}</h3><span>{tasks.length}</span></header>{tasks.length ? tasks.map(task => taskCard(task,true)) : <p>No tasks here yet.</p>}</section>; })}</div>}

    <footer className="study-task-footer">Tasks and lists are saved on this device. Eisenhower placement uses the Urgent and Important options on each task.</footer>
  </section>;
}
