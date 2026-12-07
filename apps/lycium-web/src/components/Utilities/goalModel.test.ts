import { describe, expect, it } from "vitest";
import { addStudyGoal, DEFAULT_STUDY_GOALS, isStudyGoalComplete, removeStudyGoal, setStudyGoalProgress, studyGoalProgress } from "./goalModel";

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
});
