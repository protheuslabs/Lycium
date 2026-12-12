import { describe, expect, it } from "vitest";
import { examQuestionBank } from "./examPrepBank";
import { createSectionForm, examPrepInventoryReport, gradeExamResponse, sectionQuestions, validateExamQuestionBank } from "./examPrepEngine";

describe("exam prep inventory", () => {
  it("validates the original question bank and its stimulus references", () => {
    expect(validateExamQuestionBank()).toEqual({ valid: true, errors: [] });
  });

  it("rejects duplicate choices, missing stimuli, and invalid answer indexes", () => {
    const broken = examQuestionBank.map(question => ({ ...question }));
    broken[0] = { ...broken[0]!, options: ["same", "same"], answer: 3 };
    broken[1] = { ...broken[1]!, stimulusId: "missing-stimulus" };
    const validation = validateExamQuestionBank(broken);
    expect(validation.valid).toBe(false);
    expect(validation.errors.some(error => error.includes("options must be distinct"))).toBe(true);
    expect(validation.errors.some(error => error.includes("available option"))).toBe(true);
    expect(validation.errors.some(error => error.includes("stimulus reference is missing"))).toBe(true);
  });

  it("generates reproducible forms and reports when available questions repeat", () => {
    const first = createSectionForm("sat", "reading-writing", 123);
    expect(createSectionForm("sat", "reading-writing", 123).questions.map(question => question.id)).toEqual(first.questions.map(question => question.id));
    expect(first.questions).toHaveLength(4);
    expect(createSectionForm("sat", "reading-writing", 456, sectionQuestions("sat", "reading-writing").map(question => question.id)).repeatedQuestionCount).toBe(4);
    expect(createSectionForm("sat", "reading-writing", 456, sectionQuestions("sat", "reading-writing").map(question => question.id)).notice).toContain("too small");
  });

  it("grades choice and numeric responses deterministically", () => {
    const choice = examQuestionBank.find(question => question.id === "sat-rw-001")!;
    const numeric = examQuestionBank.find(question => question.id === "act-sci-002")!;
    expect(gradeExamResponse(choice, "0")).toBe(true);
    expect(gradeExamResponse(choice, "2")).toBe(false);
    expect(gradeExamResponse(numeric, "5.61")).toBe(true);
    expect(gradeExamResponse(numeric, "5.7")).toBe(false);
    expect(gradeExamResponse(numeric, "")).toBe(false);
  });

  it("reports fixed items, reusable stimuli, and review backlog separately", () => {
    expect(examPrepInventoryReport()).toMatchObject({ uniqueFixedQuestions: 24, uniqueQuestionFamilies: 24, validatedGeneratedInstances: 0, uniqueStimuli: 2, stimulusBasedQuestions: 8, awaitingEditorialReview: 6 });
  });
});
