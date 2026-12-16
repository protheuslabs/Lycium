import { describe, expect, it } from "vitest";
import { editChore, editEventTask, editGift, renameGuest } from "./plannerEdits";

describe("planner edits", () => {
  it("changes chore frequency without clearing completion", () => {
    const items = [{ id: "1", title: "Clean", frequency: "Daily" as const, done: true }];
    expect(editChore(items, "1", " Clean desk ", "Weekly")[0]).toEqual({ id: "1", title: "Clean desk", frequency: "Weekly", done: true });
    expect(editChore(items, "1", " ", "Weekly")).toBe(items);
  });
  it("updates gift budgets while preserving purchase status", () => {
    const items = [{ id: "1", recipient: "A", idea: "Book", budget: 20, bought: true }];
    expect(editGift(items, "1", { recipient: " B ", idea: " Book ", budget: 25 })[0])
      .toEqual({ id: "1", recipient: "B", idea: "Book", budget: 25, bought: true });
    expect(editGift(items, "1", { recipient: "A", idea: "Book", budget: -1 })).toBe(items);
  });
  it("preserves task completion and guest RSVP when renaming", () => {
    const tasks = [{ id: "1", title: "Book", done: true }];
    const guests = [{ id: "1", name: "Alex", rsvp: "Going" as const }];
    expect(editEventTask(tasks, "1", " Book room ")[0]).toEqual({ ...tasks[0], title: "Book room" });
    expect(renameGuest(guests, "1", " Sam ")[0]).toEqual({ ...guests[0], name: "Sam" });
    expect(renameGuest(guests, "1", " ")).toBe(guests);
  });
});
