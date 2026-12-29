export type StudyTaskPriority = "low" | "medium" | "high";
export type StudyTaskStage = "todo" | "in-progress" | "done";
export type StudyChecklistItem = { id: string; title: string; done: boolean };
export type StudyTask = {
  id: string;
  title: string;
  listId: string;
  dueDate: string;
  priority: StudyTaskPriority;
  urgent: boolean;
  important: boolean;
  done: boolean;
  stage: StudyTaskStage;
  checklist: StudyChecklistItem[];
  createdAt: number;
  recurrence?: StudyTaskRecurrence;
  recurrenceIntervalDays?: number;
};
export type StudyTaskList = { id: string; name: string };
export type StudyTaskRecurrence = "none" | "daily" | "weekly" | "custom";

export function nextRecurrenceDate(dueDate: string, recurrence: StudyTaskRecurrence, intervalDays = 1): string {
  if (recurrence === "none" || !dueDate) return "";
  const source = new Date(`${dueDate}T00:00:00`);
  if (Number.isNaN(source.getTime()) || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || `${source.getFullYear()}-${String(source.getMonth()+1).padStart(2,"0")}-${String(source.getDate()).padStart(2,"0")}` !== dueDate) return "";
  if (recurrence === "custom" && (!Number.isInteger(intervalDays) || intervalDays < 1 || intervalDays > 180)) return "";
  const next = new Date(source);
  if (recurrence === "daily") next.setDate(next.getDate() + 1);
  else if (recurrence === "weekly") next.setDate(next.getDate() + 7);
  else next.setDate(next.getDate() + Math.max(1, Math.min(180, Math.trunc(intervalDays))));
  return `${next.getFullYear()}-${String(next.getMonth()+1).padStart(2,"0")}-${String(next.getDate()).padStart(2,"0")}`;
}
export type StudyTaskData = { tasks: StudyTask[]; lists: StudyTaskList[] };
export type NewStudyTask = Pick<StudyTask, "title" | "listId" | "dueDate" | "priority" | "urgent" | "important">;

export const DEFAULT_STUDY_TASK_DATA: StudyTaskData = {
  tasks: [],
  lists: [{ id: "inbox", name: "Inbox" }],
};

export type RecurrenceInput = { recurrence: StudyTaskRecurrence; recurrenceIntervalDays?: number };

export function createStudyTask(data: StudyTaskData, input: NewStudyTask, id: string, createdAt: number, recurrence?: RecurrenceInput): StudyTaskData {
  const title = input.title.trim();
  if (!title || (recurrence && recurrence.recurrence !== "none" && !nextRecurrenceDate(input.dueDate, recurrence.recurrence, recurrence.recurrenceIntervalDays))) return data;
  return {
    ...data,
    tasks: [{
      ...input,
      id, title, done: false, stage: "todo", checklist: [], createdAt,
      ...(recurrence && recurrence.recurrence !== "none" ? { recurrence: recurrence.recurrence, ...(typeof recurrence.recurrenceIntervalDays === "number" ? { recurrenceIntervalDays: recurrence.recurrenceIntervalDays } : {}) } : {}),
    }, ...data.tasks],
  };
}

export function createStudyTaskList(data: StudyTaskData, name: string, id: string): StudyTaskData {
  const cleanName = name.trim();
  if (!cleanName || data.lists.some(list => list.name.toLocaleLowerCase() === cleanName.toLocaleLowerCase())) return data;
  return { ...data, lists: [...data.lists, { id, name: cleanName }] };
}

export function recurrenceSpawnOnComplete(data: StudyTaskData, taskId: string): StudyTaskData {
  const task = data.tasks.find(item => item.id === taskId);
  if (task?.done || !task?.recurrence || task.recurrence === "none" || !task.dueDate) return toggleStudyTask(data, taskId);
  const recurrence = task.recurrence, intervalDays = task.recurrenceIntervalDays ?? 1;
  const nextDue = nextRecurrenceDate(task.dueDate, recurrence, intervalDays);
  if (!nextDue) return toggleStudyTask(data, taskId);
  const rootId = task.id.replace(/-r-\d{4}-\d{2}-\d{2}$/, "");
  const nextId = `${rootId}-r-${nextDue}`;
  const copy: StudyTask = { ...task, id: nextId, dueDate: nextDue, done: false, stage: "todo", checklist: task.checklist.map(item => ({ ...item, done: false })) };
  const toggled = toggleStudyTask(data, taskId);
  return toggled.tasks.some(item => item.id === nextId) ? toggled : { ...toggled, tasks: [...toggled.tasks, copy] };
}
export function toggleStudyTask(data: StudyTaskData, taskId: string): StudyTaskData {
  return { ...data, tasks: data.tasks.map(task => task.id === taskId ? { ...task, done: !task.done, stage: task.done ? "todo" : "done" } : task) };
}

export function moveStudyTask(data: StudyTaskData, taskId: string, stage: StudyTaskStage): StudyTaskData {
  return { ...data, tasks: data.tasks.map(task => task.id === taskId ? { ...task, stage, done: stage === "done" } : task) };
}

export function normalizeStudyTaskData(data: StudyTaskData): StudyTaskData {
  return { ...data, tasks: data.tasks.map(task => {
    const stage = task.stage === "todo" || task.stage === "in-progress" || task.stage === "done" ? task.stage : task.done ? "done" : "todo";
    return { ...task, stage, done: stage === "done" };
  }) };
}

export function removeStudyTask(data: StudyTaskData, taskId: string): StudyTaskData {
  return { ...data, tasks: data.tasks.filter(task => task.id !== taskId) };
}

export function addStudyChecklistItem(data: StudyTaskData, taskId: string, title: string, id: string): StudyTaskData {
  const cleanTitle = title.trim();
  if (!cleanTitle) return data;
  return {
    ...data,
    tasks: data.tasks.map(task => task.id === taskId ? {
      ...task,
      checklist: [...task.checklist, { id, title: cleanTitle, done: false }],
    } : task),
  };
}

export function toggleStudyChecklistItem(data: StudyTaskData, taskId: string, itemId: string): StudyTaskData {
  return {
    ...data,
    tasks: data.tasks.map(task => task.id === taskId ? {
      ...task,
      checklist: task.checklist.map(item => item.id === itemId ? { ...item, done: !item.done } : item),
    } : task),
  };
}

export function getStudyTaskQuadrant(task: Pick<StudyTask, "urgent" | "important">): string {
  if (task.urgent && task.important) return "Do first";
  if (task.important) return "Schedule";
  if (task.urgent) return "Quick tasks";
  return "Later";
}

export function selectStudyTasks(data: StudyTaskData, listId: string, status: "open" | "done" | "all", query = ""): StudyTask[] {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  return data.tasks.filter(task => {
    if (listId !== "all" && task.listId !== listId) return false;
    if (status === "open" && task.stage === "done" || status === "done" && task.stage !== "done") return false;
    return !normalizedQuery || task.title.toLocaleLowerCase().includes(normalizedQuery);
  });
}

export function getStudyChecklistProgress(task: StudyTask): { done: number; total: number } {
  return { done: task.checklist.filter(item => item.done).length, total: task.checklist.length };
}

export function removeStudyChecklistItem(data: StudyTaskData, taskId: string, itemId: string): StudyTaskData {
  return { ...data, tasks: data.tasks.map(task => task.id === taskId ? { ...task, checklist: task.checklist.filter(item => item.id !== itemId) } : task) };
}
