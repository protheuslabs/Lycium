import { describe, expect, it } from "vitest";
import { examQuestionBank, examQuestionRevisions, examStimuli, getExamQuestionRevision } from "./examPrepBank";
import { createSectionForm, examPrepInventoryReport, getCorrectExamOptionId, getDisplayedOptionIds, gradeExamResponse, sectionQuestions, validateExamQuestionBank } from "./examPrepEngine";

describe("exam prep inventory", () => {
  it("validates the live public bank and its stimulus references", () => {
    expect(validateExamQuestionBank(examQuestionBank, examStimuli)).toEqual({ valid: true, errors: [] });
  });

  it("rejects duplicate choices, missing stimuli, and invalid answer indexes", () => {
    const broken = examQuestionBank.map(question => ({ ...question }));
    const choiceIndex = broken.findIndex(question => question.id === "sat-rw-001");
    broken[choiceIndex] = { ...broken[choiceIndex]!, options: ["same", "same"], answer: 3 };
    broken[1] = { ...broken[1]!, stimulusId: "missing-stimulus" };
    const validation = validateExamQuestionBank(broken, examStimuli);
    expect(validation.valid).toBe(false);
    expect(validation.errors.some(error => error.includes("options must be distinct"))).toBe(true);
    expect(validation.errors.some(error => error.includes("available option"))).toBe(true);
    expect(validation.errors.some(error => error.includes("stimulus reference is missing"))).toBe(true);
  });

  it("generates reproducible forms and reports when available questions repeat", () => {
    const first = createSectionForm("sat", "reading-writing", 123, [], examQuestionBank, examStimuli);
    expect(createSectionForm("sat", "reading-writing", 123, [], examQuestionBank, examStimuli).questions.map(question => question.id)).toEqual(first.questions.map(question => question.id));
    expect(first.questions).toHaveLength(4);
    expect(createSectionForm("sat", "reading-writing", 456, sectionQuestions(examQuestionBank, "sat", "reading-writing").map(question => question.id), examQuestionBank, examStimuli).repeatedQuestionCount).toBe(4);
    expect(createSectionForm("sat", "reading-writing", 456, sectionQuestions(examQuestionBank, "sat", "reading-writing").map(question => question.id), examQuestionBank, examStimuli).notice).toContain("too small");
    const available = sectionQuestions(examQuestionBank, "sat", "reading-writing");
    const onlyUnseen = available[0]!;
    const mostlySeen = createSectionForm("sat", "reading-writing", 77, available.slice(1).map(question => question.id), examQuestionBank, examStimuli);
    expect(mostlySeen.questions.map(question => question.id)).toContain(onlyUnseen.id);
    expect(mostlySeen.repeatedQuestionCount).toBe(3);
  });

  it("refuses to assemble a full blueprint-sized form from a sampler-sized subset", () => {
    const samplerInventory = sectionQuestions(examQuestionBank, "sat", "sat-math").slice(0, 4);
    expect(() => createSectionForm("sat", "sat-math", 1, [], samplerInventory, examStimuli, 44, "sat-digital-current"))
      .toThrow(/sat-math needs 44 published questions, but only 4 are available/);
  });

  it("contains enough reviewed inventory to build one complete nonadaptive SAT and ACT core form", () => {
    expect(sectionQuestions(examQuestionBank, "sat", "reading-writing")).toHaveLength(60);
    expect(sectionQuestions(examQuestionBank, "sat", "sat-math").length).toBeGreaterThanOrEqual(44);
    expect(sectionQuestions(examQuestionBank, "act", "english")).toHaveLength(50);
    expect(sectionQuestions(examQuestionBank, "act", "act-math").length).toBeGreaterThanOrEqual(45);
    expect(sectionQuestions(examQuestionBank, "act", "reading")).toHaveLength(36);
  });

  it("builds a practice session only from the selected skill", () => {
    const question = examQuestionBank.find(item => item.framework === "sat" && item.section === "reading-writing")!;
    const targeted = createSectionForm("sat", "reading-writing", 19, [], examQuestionBank, examStimuli, 4, undefined, question.skill);
    expect(targeted.questions.length).toBeGreaterThan(0);
    expect(targeted.questions.length).toBeLessThanOrEqual(4);
    expect(targeted.questions.every(item => item.skill === question.skill)).toBe(true);
    expect(targeted.title).toContain(`${question.skill} skill practice`);
  });

  it("stores a reproducible answer order and grades by stable option ID", () => {
    const first = createSectionForm("sat", "reading-writing", 31, [], examQuestionBank, examStimuli);
    const repeat = createSectionForm("sat", "reading-writing", 31, [], examQuestionBank, examStimuli);
    expect(first.displayedOptionIdsByQuestionId).toEqual(repeat.displayedOptionIdsByQuestionId);
    for (const question of first.questions.filter(item => item.type === "single-choice")) {
      const order = first.displayedOptionIdsByQuestionId[question.id]!;
      expect(new Set(order).size).toBe(question.options!.length);
      expect(order).toContain(getCorrectExamOptionId(question)!);
      expect(gradeExamResponse(question, getCorrectExamOptionId(question)!, order)).toBe(true);
    }
  });

  it("balances correct answer positions across randomized forms", () => {
    for (const question of examQuestionBank.filter(item => item.type === "single-choice" && item.optionOrderPolicy !== "fixed")) {
      const positions = [0, 0, 0, 0];
      for (let seed = 0; seed < 200; seed += 1) {
        const order = getDisplayedOptionIds(question, seed);
        positions[order.indexOf(getCorrectExamOptionId(question)!)]! += 1;
      }
      expect(positions.every(count => count > 25 && count < 75), `${question.id}: ${positions.join(",")}`).toBe(true);
    }
  });

  it("retains retired revisions while exposing only the current published revision", () => {
    expect(getExamQuestionRevision("sat-rw-004", 1)?.publicationStatus).toBe("retired");
    expect(getExamQuestionRevision("sat-rw-004", 2)?.publicationStatus).toBe("published");
    expect(examQuestionBank.find(question => question.id === "sat-rw-004")?.revision).toBe(2);
    expect(examQuestionRevisions.length).toBeGreaterThan(25);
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
    const report = examPrepInventoryReport(examQuestionBank, examQuestionRevisions, examStimuli);
    expect(report.publishedFixedQuestions).toBe(examQuestionBank.length);
    expect(report.retainedQuestionRevisions).toBe(examQuestionRevisions.length);
    expect(report.retiredQuestionRevisions).toBe(examQuestionRevisions.filter(question => question.publicationStatus === "retired").length);
    expect(report.uniqueQuestionFamilies).toBe(examQuestionBank.length);
    expect(report.validatedGeneratedInstances).toBe(0);
    expect(report.uniqueStimuli).toBe(examStimuli.length);
    expect(report.stimulusBasedQuestions).toBe(examQuestionBank.filter(question => question.stimulusId).length);
    expect(report.awaitingEditorialReview).toBe(6);
  });
});
