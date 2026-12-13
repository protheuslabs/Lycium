import { examQuestionBank, examSectionCatalog, examStimuli, type ExamFramework, type ExamQuestion, type ExamSectionId } from "./examPrepBank";

export function validateExamQuestionBank(questions = examQuestionBank) {
  const errors: string[] = [];
  const ids = new Set<string>();
  const stimuli = new Set(examStimuli.map(item => item.id));
  const prompts = new Set<string>();
  for (const question of questions) {
    const fail = (message: string) => errors.push(`${question.id}: ${message}`);
    if (!question.id.trim() || ids.has(question.id)) fail("question ID must be non-empty and unique");
    ids.add(question.id);
    if (!Number.isInteger(question.revision) || question.revision < 1) fail("revision must be a positive integer");
    if (!question.familyId.trim() || !question.domain.trim() || !question.skill.trim()) fail("family, domain, and skill are required");
    if (!question.prompt.trim()) fail("prompt is required");
    if (question.stimulusId && !stimuli.has(question.stimulusId)) fail("stimulus reference is missing");
    if (question.type === "single-choice") {
      if (!question.options || question.options.length < 2) fail("single-choice items need at least two options");
      else {
        if (question.options.some(option => !option.trim())) fail("answer options cannot be empty");
        if (new Set(question.options.map(option => option.trim().toLowerCase())).size !== question.options.length) fail("answer options must be distinct");
        if (!Number.isInteger(question.answer) || question.answer < 0 || question.answer >= question.options.length) fail("answer key must point to one available option");
      }
    } else if (question.type === "numeric-entry") {
      if (question.options !== undefined) fail("numeric-entry items cannot have choice options");
      if (!Number.isFinite(question.answer)) fail("numeric answer must be finite");
      if (question.tolerance !== undefined && (!Number.isFinite(question.tolerance) || question.tolerance < 0)) fail("numeric tolerance must be non-negative");
    } else fail("unsupported question type");
    if (!question.explanation.trim()) fail("solution explanation is required");
    if (question.provenance.kind !== "original" || question.provenance.rights !== "lycium-original") fail("question provenance or rights must be explicit");
    const normalized = question.prompt.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (prompts.has(normalized)) fail("duplicate normalized prompt");
    prompts.add(normalized);
  }
  return { valid: errors.length === 0, errors };
}

export function sectionQuestions(framework: ExamFramework, section: ExamSectionId) {
  return examQuestionBank.filter(question => question.framework === framework && question.section === section);
}

export function examPrepInventoryReport() {
  return {
    uniqueFixedQuestions: new Set(examQuestionBank.map(question => `${question.id}@${question.revision}`)).size,
    uniqueQuestionFamilies: new Set(examQuestionBank.map(question => question.familyId)).size,
    validatedGeneratedInstances: 0,
    uniqueStimuli: new Set(examQuestionBank.map(question => question.stimulusId).filter(Boolean)).size,
    stimulusBasedQuestions: examQuestionBank.filter(question => question.stimulusId).length,
    awaitingEditorialReview: examQuestionBank.filter(question => question.provenance.reviewStatus === "editorial-review-needed").length,
    sectionCoverage: examSectionCatalog.map(section => ({ framework: section.framework, section: section.section, questions: sectionQuestions(section.framework, section.section).length })),
  };
}

export function createSectionForm(framework: ExamFramework, section: ExamSectionId, seed: number, seenQuestionIds: string[] = []) {
  const available = sectionQuestions(framework, section);
  const state = seed >>> 0;
  const sorted = [...available].sort((left, right) => stableHash(`${state}:${left.id}`) - stableHash(`${state}:${right.id}`));
  const unseen = sorted.filter(question => !seenQuestionIds.includes(question.id));
  const questions = unseen.length >= 4 ? unseen.slice(0, 4) : sorted.slice(0, 4);
  const repeatedQuestions = questions.filter(question => seenQuestionIds.includes(question.id));
  const sectionInfo = examSectionCatalog.find(item => item.framework === framework && item.section === section);
  if (questions.length !== 4) throw new Error(`Not enough published ${sectionInfo?.title ?? section} questions to generate the supported four-question sampler.`);
  return {
    id: `${framework}-${section}-sampler-v1`, revision: 1, framework, section,
    blueprintId: framework === "sat" ? "sat-digital-current" : "act-enhanced-current",
    title: `${framework.toUpperCase()} ${sectionInfo?.title ?? section} practice`, questions,
    repeatedQuestionCount: repeatedQuestions.length,
    notice: repeatedQuestions.length ? `This bank has ${available.length} questions for this sampler. ${repeatedQuestions.length} question${repeatedQuestions.length === 1 ? " was" : "s were"} previously seen; the available bank is too small to make a wholly fresh form.` : "All four questions in this form are new to this device.",
  };
}

function stableHash(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) hash = Math.imul(hash ^ value.charCodeAt(index), 16777619);
  return hash >>> 0;
}

export function gradeExamResponse(question: ExamQuestion, response: string) {
  if (!response.trim()) return false;
  if (question.type === "single-choice") return Number(response) === question.answer;
  const value = Number(response.trim());
  const tolerance = question.tolerance ?? 0;
  const roundingAllowance = Number.EPSILON * Math.max(1, Math.abs(value), Math.abs(question.answer)) * 4;
  return Number.isFinite(value) && Math.abs(value - question.answer) <= tolerance + roundingAllowance;
}

export function getStimulus(question: ExamQuestion) {
  return examStimuli.find(stimulus => stimulus.id === question.stimulusId);
}
