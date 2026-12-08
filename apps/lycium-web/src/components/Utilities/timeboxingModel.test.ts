import { describe, expect, it } from "vitest";
import { addTimebox, DEFAULT_TIMEBOX_DATA, formatTimeboxMinute, moveTimebox, parseTimeInput, removeTimebox, selectTimeboxes, toggleTimebox } from "./timeboxingModel";

const block = (id: string, startMinute: number, endMinute: number, date = "2026-12-08") => ({ id, title: `Block ${id}`, date, startMinute, endMinute, done: false });

describe("timeboxing model", () => {
  it("adds non-overlapping blocks and rejects invalid or colliding blocks", () => {
    const first = addTimebox(DEFAULT_TIMEBOX_DATA, block("a", 540, 600));
    expect(addTimebox(first, block("overlap", 599, 620))).toBe(first);
    expect(addTimebox(first, block("invalid", 700, 690))).toBe(first);
    expect(addTimebox(first, block("other-day", 540, 600, "2026-12-09")).blocks).toHaveLength(2);
  });

  it("sorts and selects the chosen date and supports completion and deletion", () => {
    const data = addTimebox(addTimebox(DEFAULT_TIMEBOX_DATA, block("late", 660, 720)), block("early", 540, 600));
    expect(selectTimeboxes(data, "2026-12-08").map(item => item.id)).toEqual(["early", "late"]);
    expect(toggleTimebox(data, "early").blocks[0].done).toBe(true);
    expect(removeTimebox(data, "late").blocks).toHaveLength(1);
  });

  it("parses and formats local 24-hour times", () => {
    expect(parseTimeInput("09:30")).toBe(570);
    expect(parseTimeInput("25:30")).toBeNull();
    expect(parseTimeInput("09:80")).toBeNull();
    expect(formatTimeboxMinute(13 * 60 + 5)).toBe("1:05 PM");
  });

  it("moves blocks while preserving duration and rejecting collisions or out-of-day moves", () => {
    const data = addTimebox(addTimebox(DEFAULT_TIMEBOX_DATA, block("a", 540, 600)), block("b", 660, 720));
    const moved = moveTimebox(data, "a", 600);
    expect(moved.blocks[0]).toMatchObject({ id: "a", startMinute: 600, endMinute: 660 });
    expect(moveTimebox(data, "a", 630)).toBe(data);
    expect(moveTimebox(data, "a", 1400)).toBe(data);
  });
});
