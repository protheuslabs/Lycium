import type { ExamFramework, ExamSectionId } from "./examPrepBank";
export type { ExamFramework, ExamSectionId } from "./examPrepBank";

export const examSectionCatalog: Array<{ framework: ExamFramework; section: ExamSectionId; title: string; subtitle: string }> = [
  { framework: "sat", section: "reading-writing", title: "Reading and Writing", subtitle: "Original skill sampler · 4 questions" },
  { framework: "sat", section: "sat-math", title: "Math", subtitle: "Original skill sampler · 4 questions" },
  { framework: "act", section: "english", title: "English", subtitle: "Original skill sampler · 4 questions" },
  { framework: "act", section: "act-math", title: "Mathematics", subtitle: "Original skill sampler · 4 questions" },
  { framework: "act", section: "reading", title: "Reading", subtitle: "Original passage set · 4 questions" },
  { framework: "act", section: "science", title: "Science (optional)", subtitle: "Original data set · 4 questions" },
];

export type ExamPrepManifest = {
  publishedFixedQuestions: number;
  editorialApprovedQuestions?: number;
  independentlyCheckedQuestions?: number;
  independentAgentReviewedQuestions?: number;
  automatedSolvedQuestions?: number;
  aiEditorialReviewedQuestions?: number;
  automatedValidationQuestions?: number;
  legacyUnverifiedQuestions?: number;
  awaitingEditorialReview?: number;
  availableFullLengthForms?: { sat: number; actCore: number };
  reviewedFullLengthForms?: { sat: number; actCore: number };
  sections: Array<{ framework: string; section: string; published: number; editorialApproved?: number; independentlyChecked?: number; aiEditorialReviewed?: number; awaitingEditorialReview?: number; legacyUnverified?: number }>;
};
