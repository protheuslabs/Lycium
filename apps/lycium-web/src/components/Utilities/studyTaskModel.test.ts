import { describe, expect, it } from "vitest";
import type { StudyTaskData } from "./studyTaskModel";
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
  selectStudyTasks,
  nextRecurrenceDate,
  recurrenceSpawnOnComplete,
  toggleStudyChecklistItem,
  toggleStudyTask,
} from "./studyTaskModel";

describe("browser-local study task model", () => {
  it("creates trimmed tasks and rejects empty titles", () => {
    const input = { title: "  Review stoichiometry  ", listId: "inbox", dueDate: "", priority: "high" as const, urgent: true, important: true };
    const data = createStudyTask(DEFAULT_STUDY_TASK_DATA, input, "task-1", 100);
    expect(data.tasks[0]).toMatchObject({ id: "task-1", title: "Review stoichiometry", createdAt: 100, done: false });
    expect(createStudyTask(data, { ...input, title: "  " }, "ignored", 101)).toBe(data);
  });

  it("creates unique named lists without duplicate names", () => {
    const lists = createStudyTaskList(DEFAULT_STUDY_TASK_DATA, "Chemistry", "chem");
    expect(lists.lists).toHaveLength(2);
    expect(createStudyTaskList(lists, " chemistry ", "duplicate")).toBe(lists);
    expect(createStudyTaskList(lists, "  ", "empty")).toBe(lists);
  });

  it("manages completion, checklist progress, and removal immutably", () => {
    const input = { title: "Practice", listId: "inbox", dueDate: "", priority: "medium" as const, urgent: false, important: true };
    const withTask = createStudyTask(DEFAULT_STUDY_TASK_DATA, input, "task-1", 100);
    const withChecklist = addStudyChecklistItem(withTask, "task-1", "Finish examples", "item-1");
    const checked = toggleStudyChecklistItem(withChecklist, "task-1", "item-1");
    expect(getStudyChecklistProgress(checked.tasks[0])).toEqual({ done: 1, total: 1 });
    expect(toggleStudyTask(checked, "task-1").tasks[0].done).toBe(true);
    expect(removeStudyTask(checked, "task-1").tasks).toEqual([]);
    expect(addStudyChecklistItem(withTask, "task-1", " ", "ignored")).toBe(withTask);
  });

  it("filters tasks and classifies all four Eisenhower quadrants", () => {
    const input = { title: "Exam review", listId: "chem", dueDate: "2026-12-10", priority: "high" as const, urgent: true, important: true };
    const data = createStudyTask(DEFAULT_STUDY_TASK_DATA, input, "task-1", 100);
    const withDone = toggleStudyTask(data, "task-1");
    expect(selectStudyTasks(withDone, "chem", "done", "exam")).toHaveLength(1);
    expect(selectStudyTasks(withDone, "all", "open", "exam")).toHaveLength(0);
    expect(selectStudyTasks(withDone, "inbox", "all")).toHaveLength(0);
    expect(getStudyTaskQuadrant({ urgent: true, important: true })).toBe("Do first");
    expect(getStudyTaskQuadrant({ urgent: false, important: true })).toBe("Schedule");
    expect(getStudyTaskQuadrant({ urgent: true, important: false })).toBe("Quick tasks");
    expect(getStudyTaskQuadrant({ urgent: false, important: false })).toBe("Later");
  });

  it("moves tasks across board stages and migrates older stored tasks", () => {
    const input = { title: "Review", listId: "inbox", dueDate: "", priority: "medium" as const, urgent: false, important: false };
    const created = createStudyTask(DEFAULT_STUDY_TASK_DATA, input, "task-1", 1);
    const migrated = normalizeStudyTaskData({ ...created, tasks: created.tasks.map(task => ({ ...task, stage: undefined } as unknown as typeof task)) });
    expect(migrated.tasks[0]).toMatchObject({ stage: "todo", done: false });
    const doing = moveStudyTask(migrated, "task-1", "in-progress");
    expect(doing.tasks[0]).toMatchObject({ stage: "in-progress", done: false });
    expect(moveStudyTask(doing, "task-1", "done").tasks[0]).toMatchObject({ stage: "done", done: true });
    expect(moveStudyTask(doing, "task-1", "todo").tasks[0]).toMatchObject({ stage: "todo", done: false });
  });
});

describe("task recurrence", () => {
  it("nextRecurrenceDate handles daily, weekly, and custom intervals", () => {
    expect(nextRecurrenceDate("2026-12-08", "none")).toBe("");
    expect(nextRecurrenceDate("", "daily")).toBe("");
    expect(nextRecurrenceDate("2026-12-08", "daily")).toBe("2026-12-09");
    expect(nextRecurrenceDate("2026-12-08", "weekly")).toBe("2026-12-15");
    expect(nextRecurrenceDate("2026-12-08", "custom", 5)).toBe("2026-12-13");
  });
  it("recurrenceSpawnOnComplete spawns a new open task and closes the original", () => {
    const base: StudyTaskData = { tasks: [{ id: "t1", title: "Read", listId: "inbox", dueDate: "2026-12-08", priority: "medium", urgent: false, important: false, stage: "todo", createdAt: 1, checklist: [], done: false, recurrence: "daily", recurrenceIntervalDays: 1 }], lists: [{ id: "inbox", name: "Inbox" }] };
    const result = recurrenceSpawnOnComplete(base, "t1");
    expect(result.tasks.filter((task: { id: string }) => task.id === "t1").at(0)?.done).toBe(true);
    expect(result.tasks).toHaveLength(2);
    const spawned = result.tasks.find((task: { id: string }) => task.id.startsWith("t1-r-"));
    expect(spawned?.dueDate).toBe("2026-12-09");
    expect(spawned?.done).toBe(false);
  });
});

it("rejects nonexistent due dates and nonintegral custom intervals rather than spawning shifted dates", () => {
  expect(nextRecurrenceDate("2027-02-30","daily")).toBe("");
  expect(nextRecurrenceDate("2027-02-28","custom",1.5)).toBe("");
  expect(nextRecurrenceDate("2027-02-28","custom",181)).toBe("");
  const input = { title:"Repeat", listId:"inbox", dueDate:"", priority:"medium" as const, urgent:false, important:false };
  expect(createStudyTask(DEFAULT_STUDY_TASK_DATA,input,"t",1,{recurrence:"daily"})).toBe(DEFAULT_STUDY_TASK_DATA);
});
