import { describe, expect, it } from "vitest";
import assignment from "../../../../../docs/course-production/drafts/average-mass-assignment-review.json";
import assessment from "../../../../../docs/course-production/drafts/average-mass-assessment-review.json";
import { parseAssessmentDocument } from "./assessmentModel";

describe("average mass review tasks", () => {
  it("validates separate ungraded practice and graded self-study documents", () => {
    const practice = parseAssessmentDocument(assignment.document);
    const check = parseAssessmentDocument(assessment.document);
    expect(practice.grading).toBe("ungraded");
    expect(check.grading).toBe("graded");
    expect(practice.id).not.toBe(check.id);
    expect(practice.tasks.map(task => task.type)).toEqual(["quiz", "response"]);
    expect(check.tasks[0]?.type).toBe("quiz");
  });
});
