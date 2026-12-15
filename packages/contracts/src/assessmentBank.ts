export type AssessmentQuestionOptionV1 = { id: string; text: string };
export type AssessmentQuestionInteractionV1 =
  | { type: "single-choice"; prompt: string; options: AssessmentQuestionOptionV1[]; answerOptionId: string; optionOrderPolicy?: "randomize" | "fixed"; distractorRationales: Array<{ optionId: string; rationale: string }> }
  | { type: "numeric-entry" | "fraction-entry"; prompt: string; expectedValue: number; tolerance?: number; unit?: string; grading: "exact" | "tolerance" }
  | { type: "math-expression"; prompt: string; expectedExpression: string; grading: "symbolic-equivalence" }
  | { type: "structured-response" | "essay"; prompt: string; rubric: string[]; wordLimit: number };

export type LyciumAssessmentQuestionV1 = {
  format: "lycium-assessment-question";
  version: 1;
  id: string;
  revision: number;
  familyId: string;
  framework: string;
  frameworkVersion: string;
  subject: string;
  section: string;
  domain: string;
  skillId: string;
  learningObjectives: string[];
  knowledgeConceptIds: string[];
  difficulty: { authorEstimate: "foundation" | "developing" | "challenging"; empirical?: { sampleSize: number; proportionCorrect: number; method: string; version: string; observedAt?: string } };
  estimatedSeconds: number;
  stimulusId?: string;
  stimulusRevision?: number;
  interaction: AssessmentQuestionInteractionV1;
  solution: string;
  accessibility?: Record<string, string | boolean | unknown[]>;
  commonMisconceptions?: string[];
  provenance: { kind: "original" | "licensed" | "authorized-adaptation"; rights: string; sourceReference?: string; notes?: string };
  authoring: { createdAt: string; authorId?: string; batchId: string };
  review: { status: "generated" | "structurally-validated" | "independently-checked" | "editorial-review-required" | "approved" | "legacy-unverified"; history: Array<{ reviewer: string; reviewerType: "automated" | "independent-agent" | "ai-editorial" | "human-editorial" | "empirical-psychometric"; action: "independent-solve" | "editorial-approval" | "rejection" | "revision-request"; at: string; notes?: string }> };
  publicationStatus: "draft" | "published" | "retired";
};

export type LyciumAssessmentStimulusV1 = {
  format: "lycium-assessment-stimulus";
  version: 1;
  id: string;
  revision: number;
  framework: string;
  kind: "passage" | "table" | "chart" | "graph" | "diagram" | "audio" | "video";
  title: string;
  content: string | Array<Array<string | number>> | Record<string, unknown>;
  accessibility?: Record<string, string | boolean>;
  provenance: { kind: "original" | "licensed" | "authorized-adaptation"; rights: string; sourceReference?: string };
  publicationStatus: "draft" | "published" | "retired";
};

export type LyciumAssessmentQuestionBatchV1 = {
  format: "lycium-assessment-question-batch";
  version: 1;
  batchId: string;
  createdAt: string;
  questions: LyciumAssessmentQuestionV1[];
  stimuli: LyciumAssessmentStimulusV1[];
};
