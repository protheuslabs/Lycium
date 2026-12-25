import { describe, expect, it } from "vitest";
import { completePomodoroState, DEFAULT_FOCUS_STATE, focusRemaining, getFocusTask, todayFocusSeconds } from "./pomodoroStore";

describe("shared focus timer calculations", () => {
  it("counts down from the selected Pomodoro phase using its persisted anchor", () => {
    const state = { ...DEFAULT_FOCUS_STATE, running: true, anchor: 10_000, phase: "short" as const, elapsed: 3 };
    expect(focusRemaining(state, 12_000)).toBe(295);
    expect(focusRemaining({ ...state, running: false }, 12_000)).toBe(297);
  });

  it("counts up for Flowmodoro and stopwatch sessions", () => {
    const flow = { ...DEFAULT_FOCUS_STATE, mode: "flow" as const, running: true, anchor: 5_000, elapsed: 90 };
    expect(focusRemaining(flow, 15_000)).toBe(100);
    expect(focusRemaining({ ...flow, mode: "stopwatch" }, 15_000)).toBe(100);
    expect(completePomodoroState({ ...flow, elapsed: 0 }, 5_000, "early")).toBeNull();
    expect(completePomodoroState({ ...flow, mode: "stopwatch", elapsed: 0 }, 5_000, "early")).toBeNull();
  });

  it("counts down from a configurable countdown duration", () => {
    const state = { ...DEFAULT_FOCUS_STATE, mode: "countdown" as const, countdownMinutes: 2, running: true, anchor: 0, elapsed: 5 };
    expect(focusRemaining(state, 10_000)).toBe(105);
    expect(focusRemaining(state, 200_000)).toBe(0);
  });

  it("sums only completed focus sessions from the requested local day", () => {
    const morning = new Date(2026, 11, 7, 9).getTime();
    const sessions = [
      { id: "1", mode: "pomodoro" as const, phase: "focus" as const, startedAt: morning - 1500_000, endedAt: morning, seconds: 1500, task: "Read" },
      { id: "2", mode: "pomodoro" as const, phase: "short" as const, startedAt: morning, endedAt: morning + 300_000, seconds: 300, task: "" },
      { id: "3", mode: "flow" as const, phase: "focus" as const, startedAt: morning, endedAt: morning + 600_000, seconds: 600, task: "Write" },
    ];
    expect(todayFocusSeconds(sessions, morning + 3600_000)).toBe(2100);
  });

  it("records a completed focus session and advances into a short break", () => {
    const now = 1_500_000;
    const state = {
      ...DEFAULT_FOCUS_STATE,
      running: true,
      anchor: now - 25 * 60_000,
      tasks: [{ id: "task-1", title: "Read chapter", done: false, estimate: 2, completed: 0 }],
    };

    expect(completePomodoroState(state, now - 1, "session-1")).toBeNull();
    const completed = completePomodoroState(state, now, "session-1");

    expect(completed).toMatchObject({ running: false, phase: "short", completedInCycle: 1 });
    expect(completed?.sessions[0]).toMatchObject({ id: "session-1", seconds: 1500, task: "Read chapter", endedAt: now });
    expect(completed?.tasks[0].completed).toBe(1);
  });

  it("starts the long break on the final cycle and honors automatic break start", () => {
    const now = 2_400_000;
    const state = {
      ...DEFAULT_FOCUS_STATE,
      running: true,
      anchor: now - 25 * 60_000,
      completedInCycle: 3,
      autoStartBreaks: true,
    };

    expect(completePomodoroState(state, now, "session-2")).toMatchObject({
      running: true,
      phase: "long",
      completedInCycle: 0,
      anchor: now,
      sessions: [{ id: "session-2", seconds: 1500 }],
    });
  });

  it("returns from a completed break to focus and honors automatic focus start", () => {
    const now = 300_000;
    const state = {
      ...DEFAULT_FOCUS_STATE,
      phase: "short" as const,
      running: true,
      anchor: now - 5 * 60_000,
      autoStartFocus: true,
    };

    expect(completePomodoroState(state, now, "session-3")).toMatchObject({
      running: true,
      phase: "focus",
      anchor: now,
      sessions: [{ id: "session-3", phase: "short", seconds: 300 }],
    });
  });
});

it("credits the explicitly selected task, not the first pending task", () => {
  const tasks = [
    { id:"first", title:"Read", done:false, estimate:1, completed:0 },
    { id:"second", title:"Review", done:false, estimate:2, completed:0 },
  ];
  const state = { ...DEFAULT_FOCUS_STATE, activeTaskId:"second", tasks, running:true, anchor:0 };
  const completed = completePomodoroState(state, 1500_000, "s");
  expect(getFocusTask(state)?.id).toBe("second");
  expect(completed?.sessions[0].task).toBe("Review");
  expect(completed?.tasks.map(task=>task.completed)).toEqual([0,1]);
  expect(getFocusTask({ ...state, tasks: [tasks[0], {...tasks[1], done:true}] })?.id).toBe("first");
});
