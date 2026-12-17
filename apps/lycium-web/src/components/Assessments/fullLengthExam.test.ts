import { describe, expect, it } from "vitest";
import { examQuestionBank, examStimuli, type ExamQuestion, type ExamSectionId } from "./examPrepBank";
import { createFullLengthExamForm, examModulePlans, advanceFullLengthExam, moveFullLengthExamQuestion, startFullLengthExam, type FullLengthExamForm } from "./fullLengthExam";

function fixtureBank(section: ExamSectionId, count: number) {
  const template = examQuestionBank.find(question => question.section === section);
  if (!template) throw new Error(`No published fixture question for ${section}.`);
  return Array.from({ length: count }, (_, index) => ({
    ...template,
    id: `${template.id}-fixture-${index + 1}`,
    familyId: `${template.familyId}-fixture-${index + 1}`,
    publicationStatus: "published" as const,
  } satisfies ExamQuestion));
}

function blueprintBanks(framework: "sat" | "act") {
  const sectionCounts: Partial<Record<ExamSectionId, number>> = framework === "sat"
    ? { "reading-writing": 54, "sat-math": 44 }
    : { english: 50, "act-math": 45, reading: 36 };
  return Object.fromEntries(Object.entries(sectionCounts).map(([section, count]) => [section, { questions: fixtureBank(section as ExamSectionId, count!), stimuli: [] }])) as Partial<Record<ExamSectionId, { questions: ExamQuestion[]; stimuli: [] }>>;
}

function lifecycleForm(): FullLengthExamForm {
  const question = examQuestionBank[0]!;
  const questions = [1, 2].map(index => ({ ...question, id: `lifecycle-${index}`, familyId: `lifecycle-family-${index}` }));
  return {
    id: "lifecycle", revision: 1, framework: "sat", blueprintId: "fixture", title: "Timer fixture", questionCount: 3,
    modules: [
      { id: "first", title: "First module", section: question.section, questionCount: 2, durationSeconds: 100, breakAfterSeconds: 50, questions, stimuli: [], displayedOptionIdsByQuestionId: {} },
      { id: "second", title: "Second module", section: question.section, questionCount: 1, durationSeconds: 100, breakAfterSeconds: 0, questions: [{ ...question, id: "lifecycle-3", familyId: "lifecycle-family-3" }], stimuli: [], displayedOptionIdsByQuestionId: {} },
    ],
  };
}

describe("full-length examination assembly and timing", () => {
  it("assembles complete SAT and core ACT question counts and module plans", () => {
    const sat = createFullLengthExamForm("sat", 15, blueprintBanks("sat"));
    const act = createFullLengthExamForm("act", 16, blueprintBanks("act"));
    expect(sat.modules.map(module => module.questionCount)).toEqual([27, 27, 22, 22]);
    expect(sat.questionCount).toBe(98);
    expect(sat.modules[1]?.breakAfterSeconds).toBe(600);
    expect(new Set(sat.modules.flatMap(module => module.questions.map(question => question.id))).size).toBe(98);
    expect(act.modules.map(module => module.questionCount)).toEqual([50, 45, 36]);
    expect(act.questionCount).toBe(131);
    expect(examModulePlans("act").every(module => module.section !== "science")).toBe(true);
  });

  it("assembles real published SAT and ACT banks without repeated questions", () => {
    const banks = Object.fromEntries(
      ["reading-writing", "sat-math", "english", "act-math", "reading"].map(section => [section, {
        questions: examQuestionBank.filter(question => question.section === section),
        stimuli: examStimuli,
      }]),
    ) as Partial<Record<ExamSectionId, { questions: ExamQuestion[]; stimuli: typeof examStimuli }>>;
    const sat = createFullLengthExamForm("sat", 20261213, banks);
    const act = createFullLengthExamForm("act", 20261213, banks);
    expect(sat.questionCount).toBe(98);
    expect(act.questionCount).toBe(131);
    for (const form of [sat, act]) {
      const ids = form.modules.flatMap(module => module.questions.map(question => question.id));
      expect(new Set(ids).size).toBe(ids.length);
      expect(form.modules.every(module => module.questions.length === module.questionCount)).toBe(true);
    }
  });

  it("includes a separate timed optional Science section only when requested", () => {
    const banks = Object.fromEntries(["english", "act-math", "reading", "science"].map(section => [section, {
      questions: examQuestionBank.filter(question => question.section === section), stimuli: examStimuli,
    }])) as Partial<Record<ExamSectionId, { questions: ExamQuestion[]; stimuli: typeof examStimuli }>>;
    const core = createFullLengthExamForm("act", 123, banks);
    const extended = createFullLengthExamForm("act", 123, banks, true);
    expect(core.questionCount).toBe(131);
    expect(extended.questionCount).toBe(171);
    expect(extended.id).not.toBe(core.id);
    expect(extended.modules.at(-1)).toMatchObject({ section: "science", questionCount: 40, durationSeconds: 2400 });
    expect(extended.modules.at(-1)!.stimuli.length).toBeGreaterThan(0);
  });

  it("records per-question and per-module time using wall-clock deadlines", () => {
    const form = lifecycleForm();
    let run = startFullLengthExam(form, 1_000);
    run = moveFullLengthExamQuestion(run, 1, 11_000);
    expect(run.questionTimeSpentSecondsById?.["lifecycle-1"]).toBe(10);
    run = advanceFullLengthExam(run, 31_000);
    expect(run.moduleTimeSpentSecondsById?.first).toBe(30);
    expect(run.stage).toBe("break");
    run = advanceFullLengthExam(run, 41_000);
    expect(run.stage).toBe("module");
    expect(run.deadlineAt).toBe(141_000);
    expect(run.questionTimeSpentSecondsById?.["lifecycle-2"]).toBe(20);
  });

  it("does not extend later modules when a backgrounded tab misses multiple deadlines", () => {
    const form = lifecycleForm();
    const shortForm: FullLengthExamForm = {
      ...form,
      modules: form.modules.map(module => ({ ...module, durationSeconds: 10, breakAfterSeconds: module.id === "first" ? 10 : 0 })),
    };
    let run = startFullLengthExam(shortForm, 0);
    run = advanceFullLengthExam(run, 35_000);
    expect(run.stage).toBe("complete");
    expect(run.moduleTimeSpentSecondsById).toEqual({ first: 10, second: 10 });
    expect(run.submittedAt).toBe(new Date(35_000).toISOString());
  });
});
