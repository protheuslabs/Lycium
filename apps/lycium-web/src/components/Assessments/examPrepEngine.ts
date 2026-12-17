import type { ExamFramework, ExamQuestion, ExamSectionId, ExamStimulus } from "./examPrepBank";
import { examSectionCatalog } from "./examPrepCatalog";

export function validateExamQuestionBank(questions: ExamQuestion[], stimuli: ExamStimulus[]) {
  const errors: string[] = [];
  const ids = new Set<string>();
  const stimulusIds = new Set(stimuli.map(item => item.id));
  const prompts = new Set<string>();
  for (const question of questions) {
    const fail = (message: string) => errors.push(`${question.id}: ${message}`);
    if (!question.id.trim() || ids.has(question.id)) fail("question ID must be non-empty and unique");
    ids.add(question.id);
    if (!Number.isInteger(question.revision) || question.revision < 1) fail("revision must be a positive integer");
    if (!question.familyId.trim() || !question.domain.trim() || !question.skill.trim()) fail("family, domain, and skill are required");
    if (!question.prompt.trim()) fail("prompt is required");
    if (question.stimulusId && !stimulusIds.has(question.stimulusId)) fail("stimulus reference is missing");
    if (question.type === "single-choice") {
      if (!question.options || question.options.length < 2) fail("single-choice items need at least two options");
      else {
        if (question.options.some(option => !option.trim())) fail("answer options cannot be empty");
        if (new Set(question.options.map(option => option.trim().toLowerCase())).size !== question.options.length) fail("answer options must be distinct");
        if (!Number.isInteger(question.answer) || question.answer < 0 || question.answer >= question.options.length) fail("answer key must point to one available option");
        const optionIds = getExamOptionIds(question);
        if (optionIds.length !== question.options.length || optionIds.some(id => !id.trim()) || new Set(optionIds).size !== optionIds.length) fail("single-choice option IDs must be stable, non-empty, and unique");
        if (question.optionOrderPolicy !== undefined && question.optionOrderPolicy !== "randomize" && question.optionOrderPolicy !== "fixed") fail("option ordering policy is unsupported");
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

export function sectionQuestions(questions: ExamQuestion[], framework: ExamFramework, section: ExamSectionId) {
  return questions.filter(question => question.framework === framework && question.section === section && question.publicationStatus !== "retired");
}

export function examPrepInventoryReport(questions: ExamQuestion[], revisions: ExamQuestion[], stimuli: ExamStimulus[]) {
  return {
    publishedFixedQuestions: new Set(questions.filter(question => question.publicationStatus !== "retired").map(question => `${question.id}@${question.revision}`)).size,
    retainedQuestionRevisions: new Set(revisions.map(question => `${question.id}@${question.revision}`)).size,
    retiredQuestionRevisions: revisions.filter(question => question.publicationStatus === "retired").length,
    uniqueQuestionFamilies: new Set(questions.filter(question => question.publicationStatus !== "retired").map(question => question.familyId)).size,
    validatedGeneratedInstances: 0,
    uniqueStimuli: new Set(stimuli.map(item => item.id)).size,
    stimulusBasedQuestions: questions.filter(question => question.publicationStatus !== "retired" && question.stimulusId).length,
    awaitingEditorialReview: questions.filter(question => question.publicationStatus !== "retired" && question.provenance.reviewStatus === "editorial-review-needed").length,
    sectionCoverage: examSectionCatalog.map(section => ({ framework: section.framework, section: section.section, questions: sectionQuestions(questions, section.framework, section.section).length })),
  };
}

export class FormInventoryError extends Error {
  readonly code = "insufficient-inventory";
  readonly requiredQuestions: number;
  readonly availableQuestions: number;
  constructor(section: ExamSectionId, requiredQuestions: number, availableQuestions: number) {
    super(`${section} needs ${requiredQuestions} published questions, but only ${availableQuestions} are available. The form was not generated because it would violate the requested blueprint.`);
    this.name = "FormInventoryError";
    this.requiredQuestions = requiredQuestions;
    this.availableQuestions = availableQuestions;
  }
}

export function createSectionForm(framework: ExamFramework, section: ExamSectionId, seed: number, seenQuestionIds: string[] = [], bank: ExamQuestion[] = [], stimuli: ExamStimulus[] = [], requiredQuestionCount = 4, blueprintId?: string, targetedSkillId?: string) {
  const sectionInventory = sectionQuestions(bank, framework, section);
  const available = targetedSkillId ? sectionInventory.filter(question => question.skill === targetedSkillId) : sectionInventory;
  if (targetedSkillId && available.length === 0) throw new FormInventoryError(section, 1, 0);
  const state = seed >>> 0;
  const sorted = [...available].sort((left, right) => stableHash(`${state}:${left.id}`) - stableHash(`${state}:${right.id}`));
  const seen = new Set(seenQuestionIds);
  const unseen = sorted.filter(question => !seen.has(question.id));
  const previouslySeen = sorted.filter(question => seen.has(question.id));
  const requestedCount = targetedSkillId ? Math.min(requiredQuestionCount, available.length) : requiredQuestionCount;
  const questions = [...unseen, ...previouslySeen].slice(0, requestedCount);
  const displayedOptionIdsByQuestionId = Object.fromEntries(questions
    .filter(question => question.type === "single-choice")
    .map(question => [question.id, getDisplayedOptionIds(question, state)]));
  const repeatedQuestions = questions.filter(question => seenQuestionIds.includes(question.id));
  const sectionInfo = examSectionCatalog.find(item => item.framework === framework && item.section === section);
  if (!Number.isInteger(requiredQuestionCount) || requiredQuestionCount < 1) throw new Error("A form must request a positive integer number of questions.");
  if (questions.length !== requestedCount) throw new FormInventoryError(section, requestedCount, available.length);
  return {
    id: `${framework}-${section}-sampler-v1`, revision: 1, framework, section,
    blueprintId: blueprintId ?? (framework === "sat" ? "sat-digital-current" : "act-enhanced-current"),
    title: `${framework.toUpperCase()} ${sectionInfo?.title ?? section}${targetedSkillId ? ` · ${targetedSkillId} skill practice` : " practice"}`, questions,
    stimuli: stimuli.filter(stimulus => questions.some(question => question.stimulusId === stimulus.id)),
    displayedOptionIdsByQuestionId,
    repeatedQuestionCount: repeatedQuestions.length,
    notice: repeatedQuestions.length ? `This bank has ${available.length} ${targetedSkillId ? "questions for this skill" : "questions for this sampler"}. ${repeatedQuestions.length} question${repeatedQuestions.length === 1 ? " was" : "s were"} previously seen; the available bank is too small to make a wholly fresh form.` : targetedSkillId ? `${questions.length} available question${questions.length === 1 ? "" : "s"} target ${targetedSkillId}.` : "All four questions in this form are new to this device.",
  };
}

function stableHash(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) hash = Math.imul(hash ^ value.charCodeAt(index), 16777619);
  return hash >>> 0;
}

export function getExamOptionIds(question: ExamQuestion) {
  if (question.type !== "single-choice" || !question.options) return [];
  return question.optionIds ?? question.options.map((_, index) => `${question.id}@${question.revision}:option-${index + 1}`);
}

export function getCorrectExamOptionId(question: ExamQuestion) {
  return question.type === "single-choice" ? getExamOptionIds(question)[question.answer] : undefined;
}

export function getDisplayedOptionIds(question: ExamQuestion, seed: number) {
  const optionIds = getExamOptionIds(question);
  if (question.type !== "single-choice" || question.optionOrderPolicy === "fixed") return optionIds;
  const shuffled = [...optionIds];
  const random = seededRandom(stableHash(`${seed >>> 0}:${question.id}`));
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex]!, shuffled[index]!];
  }
  return shuffled;
}

function seededRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ value >>> 15, value | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

export function gradeExamResponse(question: ExamQuestion, response: string, displayedOptionIds?: string[]) {
  if (!response.trim()) return false;
  if (question.type === "single-choice") {
    const correctOptionId = getCorrectExamOptionId(question);
    if (displayedOptionIds) return displayedOptionIds.includes(response) && response === correctOptionId;
    // Legacy attempts stored the canonical option index before stable option IDs were added.
    return response === correctOptionId || Number(response) === question.answer;
  }
  const input = response.trim();
  const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
  const fraction = input.split("/");
  if (fraction.length > 2 || fraction.some(part => !decimal.test(part.trim()))) return false;
  const value = fraction.length === 2 ? Number(fraction[0]) / Number(fraction[1]) : Number(input);
  const tolerance = question.tolerance ?? 0;
  const roundingAllowance = Number.EPSILON * Math.max(1, Math.abs(value), Math.abs(question.answer)) * 4;
  return Number.isFinite(value) && Math.abs(value - question.answer) <= tolerance + roundingAllowance;
}

export function getStimulus(question: ExamQuestion, stimuli: ExamStimulus[] = []) {
  return stimuli.find(stimulus => stimulus.id === question.stimulusId && (question.stimulusRevision === undefined || stimulus.revision === question.stimulusRevision));
}
