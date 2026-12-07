import { describe, expect, it } from "vitest";
import { DEFAULT_FOCUS_STATE, focusRemaining, todayFocusSeconds } from "./pomodoroStore";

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
});
