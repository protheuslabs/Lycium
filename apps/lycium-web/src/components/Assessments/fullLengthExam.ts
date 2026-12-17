import satBlueprint from "../../../../../docs/assessments/blueprints/sat-digital-current.json";
import actBlueprint from "../../../../../docs/assessments/blueprints/act-enhanced-current.json";
import { resolveAssessmentSectionPlan, type AssessmentBlueprint } from "@lycium/contracts";
import type { ExamFramework, ExamQuestion, ExamSectionId, ExamStimulus } from "./examPrepBank";
import { createSectionForm } from "./examPrepEngine";

type BlueprintSectionId = "reading-writing" | "math" | "english" | "mathematics" | "reading" | "science";

export type ExamModulePlan = {
  id: string;
  title: string;
  section: ExamSectionId;
  questionCount: number;
  durationSeconds: number;
  breakAfterSeconds: number;
};

export type FullLengthExamForm = {
  id: string;
  revision: number;
  framework: ExamFramework;
  blueprintId: string;
  title: string;
  modules: Array<ExamModulePlan & {
    questions: ExamQuestion[];
    stimuli: ExamStimulus[];
    displayedOptionIdsByQuestionId: Record<string, string[]>;
  }>;
  questionCount: number;
};

export type FullLengthExamRun = {
  form: FullLengthExamForm;
  startedAt: string;
  stage: "module" | "break" | "complete";
  moduleIndex: number;
  questionIndex: number;
  deadlineAt: number;
  breakDeadlineAt?: number;
  responses: Record<string, string>;
  reviewFlags: string[];
  eliminatedOptionIdsByQuestionId: Record<string, string[]>;
  questionStartedAt?: number;
  questionTimeSpentSecondsById?: Record<string, number>;
  moduleTimeSpentSecondsById?: Record<string, number>;
  submittedAt?: string;
};

const sat = satBlueprint as AssessmentBlueprint;
const act = actBlueprint as AssessmentBlueprint;
const sectionIdMap: Record<BlueprintSectionId, ExamSectionId> = {
  "reading-writing": "reading-writing",
  math: "sat-math",
  english: "english",
  mathematics: "act-math",
  reading: "reading",
  science: "science",
};

export function examModulePlans(framework: ExamFramework, includeScience = false): ExamModulePlan[] {
  const blueprint = framework === "sat" ? sat : act;
  const sections = blueprint.sections.filter(section =>
    framework === "sat" || ["english", "mathematics", "reading", ...(includeScience ? ["science"] : [])].includes(section.id),
  );
  return sections.flatMap(section => {
    const mappedSection = sectionIdMap[section.id as BlueprintSectionId];
    if (!mappedSection) return [];
    const plan = resolveAssessmentSectionPlan(blueprint, section.id);
    const modules = plan.modules.length > 0
      ? plan.modules
      : [{ id: section.id, questionCount: section.questionCount, minutes: section.minutes, difficultyMix: "blueprint mixed", navigation: "module review until time expires" }];
    return modules.map((module, index) => {
      const isLastInSection = index === modules.length - 1;
      const breakAfter = isLastInSection
        ? blueprint.breaks?.find(item => item.afterSection === section.id)?.minutes ?? 0
        : 0;
      return {
        id: `${section.id}:${module.id}`,
        title: modules.length > 1 ? `${section.title} · Module ${index + 1}` : section.title,
        section: mappedSection,
        questionCount: module.questionCount,
        durationSeconds: module.minutes * 60,
        breakAfterSeconds: breakAfter * 60,
      };
    });
  });
}

export function createFullLengthExamForm(
  framework: ExamFramework,
  seed: number,
  banks: Partial<Record<ExamSectionId, { questions: ExamQuestion[]; stimuli: ExamStimulus[] }>>,
  includeScience = false,
): FullLengthExamForm {
  const blueprint = framework === "sat" ? sat : act;
  const plans = examModulePlans(framework, includeScience);
  const questionsBySection = new Map<ExamSectionId, ExamQuestion[]>();
  const stimuliBySection = new Map<ExamSectionId, ExamStimulus[]>();
  const formsBySection = new Map<ExamSectionId, ReturnType<typeof createSectionForm>>();

  for (const plan of plans) {
    const bank = banks[plan.section] ?? { questions: [], stimuli: [] };
    if (!formsBySection.has(plan.section)) {
      const publishedQuestions = bank.questions.filter(question => question.publicationStatus === "published");
      const sectionQuestionCount = plans.filter(item => item.section === plan.section).reduce((sum, item) => sum + item.questionCount, 0);
      const sectionForm = createSectionForm(
        framework,
        plan.section,
        (seed ^ stableHash(plan.section)) >>> 0,
        [],
        publishedQuestions,
        bank.stimuli,
        sectionQuestionCount,
        blueprint.id,
      );
      formsBySection.set(plan.section, sectionForm);
      const grouped = new Map<string, ExamQuestion[]>();
      for (const question of sectionForm.questions) {
        const key = question.stimulusId ?? question.id;
        grouped.set(key, [...(grouped.get(key) ?? []), question]);
      }
      questionsBySection.set(plan.section, [...grouped.values()].flat());
      stimuliBySection.set(plan.section, sectionForm.stimuli);
    }
  }

  const modules = plans.map(plan => {
    const sectionQuestions = questionsBySection.get(plan.section) ?? [];
    const offset = plans.slice(0, plans.indexOf(plan)).filter(item => item.section === plan.section).reduce((sum, item) => sum + item.questionCount, 0);
    const questions = sectionQuestions.slice(offset, offset + plan.questionCount);
    const sectionForm = formsBySection.get(plan.section)!;
    return {
      ...plan,
      questions,
      stimuli: (stimuliBySection.get(plan.section) ?? []).filter(stimulus => questions.some(question => question.stimulusId === stimulus.id)),
      displayedOptionIdsByQuestionId: Object.fromEntries(questions
        .filter(question => question.type === "single-choice")
        .map(question => [question.id, sectionForm.displayedOptionIdsByQuestionId[question.id] ?? []])),
    };
  });

  return {
    id: `${framework}-full-length-v1-${seed.toString(36)}${framework === "act" && includeScience ? "-science" : ""}`,
    revision: 1,
    framework,
    blueprintId: blueprint.id,
    title: framework === "sat" ? "Digital SAT · Full-Length Practice" : includeScience ? "Enhanced ACT · Core and Science Practice" : "Enhanced ACT · Core Practice",
    modules,
    questionCount: modules.reduce((sum, module) => sum + module.questions.length, 0),
  };
}

export function startFullLengthExam(form: FullLengthExamForm, now = Date.now()): FullLengthExamRun {
  const firstModule = form.modules[0];
  if (!firstModule) throw new Error("A full-length exam needs at least one timed module.");
  return {
    form,
    startedAt: new Date(now).toISOString(),
    stage: "module",
    moduleIndex: 0,
    questionIndex: 0,
    deadlineAt: now + firstModule.durationSeconds * 1000,
    responses: {},
    reviewFlags: [],
    eliminatedOptionIdsByQuestionId: {},
    questionStartedAt: now,
    questionTimeSpentSecondsById: {},
    moduleTimeSpentSecondsById: {},
  };
}

export function advanceFullLengthExam(run: FullLengthExamRun, now = Date.now()): FullLengthExamRun {
  if (run.stage === "complete") return run;
  if (run.stage === "break") {
    const nextModule = run.form.modules[run.moduleIndex];
    if (!nextModule) return { ...run, stage: "complete", submittedAt: new Date(now).toISOString() };
    const breakExpired = now >= (run.breakDeadlineAt ?? now);
    const startedAt = breakExpired ? run.breakDeadlineAt! : now;
    const next = { ...run, stage: "module" as const, questionIndex: 0, deadlineAt: startedAt + nextModule.durationSeconds * 1000, questionStartedAt: startedAt, breakDeadlineAt: undefined };
    return next.deadlineAt <= now ? advanceFullLengthExam(next, now) : next;
  }

  const currentModule = run.form.modules[run.moduleIndex];
  if (!currentModule) return { ...run, stage: "complete", submittedAt: new Date(now).toISOString() };
  const expired = now >= run.deadlineAt;
  const transitionAt = expired ? run.deadlineAt : now;
  const currentQuestion = currentModule.questions[run.questionIndex];
  const questionTimeSpentSecondsById = currentQuestion
    ? recordQuestionTime(run, currentQuestion.id, transitionAt)
    : run.questionTimeSpentSecondsById ?? {};
  const moduleTimeSpentSecondsById = {
    ...run.moduleTimeSpentSecondsById,
    [currentModule.id]: Math.max(0, Math.min(currentModule.durationSeconds, Math.floor((transitionAt - (run.deadlineAt - currentModule.durationSeconds * 1000)) / 1000))),
  };
  const nextIndex = run.moduleIndex + 1;
  const nextModule = run.form.modules[nextIndex];
  if (!nextModule) return { ...run, stage: "complete", questionTimeSpentSecondsById, moduleTimeSpentSecondsById, submittedAt: new Date(now).toISOString() };
  if (currentModule.breakAfterSeconds > 0) {
    const breakEnd = transitionAt + currentModule.breakAfterSeconds * 1000;
    const next = { ...run, stage: "break" as const, moduleIndex: nextIndex, questionIndex: 0, questionStartedAt: undefined, questionTimeSpentSecondsById, moduleTimeSpentSecondsById, breakDeadlineAt: breakEnd, deadlineAt: 0 };
    return breakEnd <= now ? advanceFullLengthExam(next, now) : next;
  }
  const next = { ...run, stage: "module" as const, moduleIndex: nextIndex, questionIndex: 0, deadlineAt: transitionAt + nextModule.durationSeconds * 1000, questionStartedAt: transitionAt, questionTimeSpentSecondsById, moduleTimeSpentSecondsById };
  return next.deadlineAt <= now ? advanceFullLengthExam(next, now) : next;
}

export function moveFullLengthExamQuestion(run: FullLengthExamRun, questionIndex: number, now = Date.now()): FullLengthExamRun {
  const module = run.form.modules[run.moduleIndex];
  if (run.stage !== "module" || !module || questionIndex < 0 || questionIndex >= module.questions.length || questionIndex === run.questionIndex) return run;
  const currentQuestion = module.questions[run.questionIndex];
  return {
    ...run,
    questionIndex,
    questionStartedAt: now,
    questionTimeSpentSecondsById: currentQuestion
      ? recordQuestionTime(run, currentQuestion.id, now)
      : run.questionTimeSpentSecondsById ?? {},
  };
}

export function fullLengthTimeRemaining(run: FullLengthExamRun, now = Date.now()) {
  if (run.stage === "complete") return 0;
  const deadline = run.stage === "break" ? run.breakDeadlineAt ?? now : run.deadlineAt;
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

function recordQuestionTime(run: FullLengthExamRun, questionId: string, now: number) {
  const elapsed = Math.max(0, Math.floor((Math.min(now, run.deadlineAt) - (run.questionStartedAt ?? now)) / 1000));
  const prior = run.questionTimeSpentSecondsById?.[questionId] ?? 0;
  return { ...(run.questionTimeSpentSecondsById ?? {}), [questionId]: prior + elapsed };
}

function stableHash(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) hash = Math.imul(hash ^ value.charCodeAt(index), 16777619);
  return hash >>> 0;
}
