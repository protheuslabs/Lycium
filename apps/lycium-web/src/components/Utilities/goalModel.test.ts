import { describe, expect, it } from "vitest";
import { addGoalMilestone, addStudyGoal, DEFAULT_STUDY_GOALS, editStudyGoal, isStudyGoalComplete, removeGoalMilestone, removeStudyGoal, setStudyGoalProgress, setStudyGoalProgressInput, studyGoalProgress } from "./goalModel";

const goal = { id: "g1", title: " Finish chemistry ", current: 1, target: 5, unit: "chapters", dueDate: "2027-01-20", createdAt: 1 };

describe("study goal model", () => {
  it("adds validated goals and rejects empty or invalid targets", () => {
    const data = addStudyGoal(DEFAULT_STUDY_GOALS, goal);
    expect(data.goals[0].title).toBe("Finish chemistry");
    expect(addStudyGoal(data, { ...goal, id: "bad", target: 0 })).toBe(data);
    expect(addStudyGoal(data, { ...goal, id: "blank", unit: " " })).toBe(data);
  });

  it("clamps progress, computes completion, and ignores invalid progress", () => {
    const data = addStudyGoal(DEFAULT_STUDY_GOALS, goal);
    const half = setStudyGoalProgress(data, "g1", 2.5);
    expect(studyGoalProgress(half.goals[0])).toBe(50);
    expect(isStudyGoalComplete(half.goals[0])).toBe(false);
    const complete = setStudyGoalProgress(half, "g1", 6);
    expect(complete.goals[0].current).toBe(5);
    expect(studyGoalProgress(complete.goals[0])).toBe(100);
    expect(isStudyGoalComplete(complete.goals[0])).toBe(true);
    expect(setStudyGoalProgress(complete, "g1", -1)).toBe(complete);
  });

  it("removes a goal", () => {
    expect(removeStudyGoal(addStudyGoal(DEFAULT_STUDY_GOALS, goal), "g1")).toEqual(DEFAULT_STUDY_GOALS);
  });

  it("edits a goal without losing milestones and clamps progress to the new target", () => {
    const data = addGoalMilestone(addStudyGoal(DEFAULT_STUDY_GOALS, goal), "g1", "Read");
    const fields = { title: " Revised ", target: 0.5, unit: " pages ", dueDate: "" };
    const updated = editStudyGoal(data, "g1", fields);
    expect(updated.goals[0]).toMatchObject({ title: "Revised", unit: "pages", current: 0.5, target: 0.5, milestones: [{ title: "Read" }] });
    expect(editStudyGoal(data, "g1", { ...fields, target: 0 })).toBe(data);
  });

  it("does not reuse a surviving milestone identifier after removal", () => {
    const data = addGoalMilestone(addGoalMilestone(addStudyGoal(DEFAULT_STUDY_GOALS, goal), "g1", "A"), "g1", "B");
    const next = addGoalMilestone(removeGoalMilestone(data, "g1", "g1-0"), "g1", "C");
    expect(new Set(next.goals[0].milestones?.map(item => item.id)).size).toBe(2);
  });
});

it("does not show 100 percent before a goal is actually complete", () => {
  expect(studyGoalProgress({ ...goal, target: 1000, current: 999 })).toBe(99);
});
it("does not erase progress when a numeric input is temporarily cleared", () => {
  const data = addStudyGoal(DEFAULT_STUDY_GOALS, goal);
  expect(setStudyGoalProgressInput(data, "g1", "")).toBe(data);
  expect(setStudyGoalProgressInput(data, "g1", "0").goals[0].current).toBe(0);
});
