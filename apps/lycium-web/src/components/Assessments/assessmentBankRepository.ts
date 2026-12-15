import { browserPathForRoute } from "../../utils/courseRouting";
import type { ExamQuestion, ExamStimulus } from "./examPrepBank";
import type { ExamPrepManifest } from "./examPrepCatalog";

export type BankQuestion = {
  format: "lycium-assessment-question";
  version: 1;
  id: string;
  revision: number;
  familyId: string;
  framework: string;
  frameworkVersion: string;
  section: string;
  domain: string;
  skillId: string;
  difficulty: { authorEstimate: ExamQuestion["difficulty"] };
  stimulusId?: string;
  stimulusRevision?: number;
  interaction: {
    type: "single-choice" | "numeric-entry" | "fraction-entry" | "math-expression" | "structured-response" | "essay";
    prompt: string;
    options?: Array<{ id: string; text: string }>;
    answerOptionId?: string;
    optionOrderPolicy?: "randomize" | "fixed";
    expectedValue?: number;
    tolerance?: number;
  };
  solution: string;
  provenance: { kind: "original"; rights: string };
  review: { status: string };
  publicationStatus: "draft" | "published" | "retired";
};

export type BankStimulus = { id: string; revision: number; kind: ExamStimulus["kind"]; title: string; content: string | Array<Array<string | number>> | { description?: string; rows?: Array<Array<string | number>> }; publicationStatus?: "draft" | "published" | "retired" };
export type SectionDocument = { format: string; version: number; questions: BankQuestion[]; stimuli: BankStimulus[] };

let manifestRequest: Promise<ExamPrepManifest> | undefined;
const sectionRequests = new Map<string, Promise<{ questions: ExamQuestion[]; stimuli: ExamStimulus[] }>>();

export function loadExamPrepManifest(fetcher: typeof fetch = fetch): Promise<ExamPrepManifest> {
  manifestRequest ??= fetcher(browserPathForRoute("/assessment-bank/v1/manifest.json"))
    .then(async response => {
      if (!response.ok) throw new Error(`Question inventory could not be loaded (${response.status}).`);
      const manifest = await response.json() as ExamPrepManifest;
      if (!Number.isInteger(manifest.publishedFixedQuestions) || !Array.isArray(manifest.sections)) throw new Error("Question inventory has an unsupported format.");
      return manifest;
    }).catch(error => { manifestRequest = undefined; throw error; });
  return manifestRequest;
}

export function loadExamSection(framework: ExamQuestion["framework"], section: ExamQuestion["section"], fetcher: typeof fetch = fetch, includeRetired = false) {
  const key = `${framework}/${section}:${includeRetired ? "history" : "published"}`;
  let request = sectionRequests.get(key);
  if (!request) {
    request = fetcher(browserPathForRoute(`/assessment-bank/v1/questions/${framework.toUpperCase()}/${section}.json`))
      .then(async response => {
        if (!response.ok) throw new Error(`This ${framework.toUpperCase()} section content could not be loaded (${response.status}).`);
        const document = await response.json() as SectionDocument;
        if (document.format !== "lycium-assessment-section-bank" || document.version !== 1) throw new Error("Section content has an unsupported format.");
        const selectedQuestions = document.questions.filter(question => includeRetired || question.publicationStatus === "published");
        const stimuli = document.stimuli.filter(stimulus =>
          (includeRetired || stimulus.publicationStatus === "published") &&
          selectedQuestions.some(question => question.stimulusId === stimulus.id && question.stimulusRevision === stimulus.revision),
        ).map(toExamStimulus);
        const availableStimuli = new Set(stimuli.map(stimulus => stimulus.id));
        const missingStimulus = selectedQuestions.find(question => question.stimulusId && !availableStimuli.has(question.stimulusId));
        if (missingStimulus) throw new Error(`Question ${missingStimulus.id}@${missingStimulus.revision} references an unavailable stimulus revision.`);
        const questions = selectedQuestions.map(toExamQuestion);
        return { questions, stimuli };
      }).catch(error => { sectionRequests.delete(key); throw error; });
    sectionRequests.set(key, request);
  }
  return request;
}

export function toExamQuestion(question: BankQuestion): ExamQuestion {
  if (question.interaction.type === "single-choice") {
    const options = question.interaction.options ?? [];
    const answer = options.findIndex(option => option.id === question.interaction.answerOptionId);
    if (answer < 0) throw new Error(`Question ${question.id}@${question.revision} has an unresolved answer option.`);
    return {
      id: question.id, revision: question.revision, familyId: question.familyId,
      framework: question.framework.toLowerCase() as ExamQuestion["framework"], frameworkVersion: question.frameworkVersion,
      section: question.section as ExamQuestion["section"], domain: question.domain, skill: question.skillId,
      difficulty: question.difficulty.authorEstimate, type: "single-choice", stimulusId: question.stimulusId, stimulusRevision: question.stimulusRevision,
      prompt: question.interaction.prompt, options: options.map(option => option.text), optionIds: options.map(option => option.id),
      optionOrderPolicy: question.interaction.optionOrderPolicy ?? "randomize", answer, explanation: question.solution,
      publicationStatus: question.publicationStatus,
      provenance: { kind: "original", rights: question.provenance.rights, reviewStatus: question.review.status === "editorial-review-required" ? "editorial-review-needed" : question.review.status === "legacy-unverified" ? "legacy-unverified" : "deterministic-checked" },
    };
  }
  if (question.interaction.type !== "numeric-entry" && question.interaction.type !== "fraction-entry") throw new Error(`Question interaction ${question.interaction.type} is not yet supported by the public sampler renderer.`);
  if (typeof question.interaction.expectedValue !== "number") throw new Error(`Question ${question.id}@${question.revision} is missing a numeric answer.`);
  return {
    id: question.id, revision: question.revision, familyId: question.familyId,
    framework: question.framework.toLowerCase() as ExamQuestion["framework"], frameworkVersion: question.frameworkVersion,
    section: question.section as ExamQuestion["section"], domain: question.domain, skill: question.skillId,
    difficulty: question.difficulty.authorEstimate, type: "numeric-entry", stimulusId: question.stimulusId, stimulusRevision: question.stimulusRevision,
    prompt: question.interaction.prompt, answer: question.interaction.expectedValue, tolerance: question.interaction.tolerance,
    explanation: question.solution, publicationStatus: question.publicationStatus,
    provenance: { kind: "original", rights: question.provenance.rights, reviewStatus: question.review.status === "editorial-review-required" ? "editorial-review-needed" : question.review.status === "legacy-unverified" ? "legacy-unverified" : "deterministic-checked" },
  };
}

export function toExamStimulus(stimulus: BankStimulus): ExamStimulus {
  if (typeof stimulus.content === "string") return { id: stimulus.id, revision: stimulus.revision, title: stimulus.title, kind: stimulus.kind, body: stimulus.content };
  const content = Array.isArray(stimulus.content) ? { rows: stimulus.content } : stimulus.content;
  return {
    id: stimulus.id, revision: stimulus.revision, title: stimulus.title, kind: stimulus.kind,
    body: content.description ?? "",
    rows: content.rows?.map(row => [String(row[0] ?? ""), String(row[1] ?? ""), String(row[2] ?? "")] as [string, string, string]),
  };
}
