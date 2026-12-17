import actMath from "../../../../../assessment-bank/v1/questions/ACT/act-math.json";
import actEnglish from "../../../../../assessment-bank/v1/questions/ACT/english.json";
import actReading from "../../../../../assessment-bank/v1/questions/ACT/reading.json";
import actScience from "../../../../../assessment-bank/v1/questions/ACT/science.json";
import satMath from "../../../../../assessment-bank/v1/questions/SAT/sat-math.json";
import satReadingWriting from "../../../../../assessment-bank/v1/questions/SAT/reading-writing.json";
import { toExamQuestion, toExamStimulus, type SectionDocument } from "./assessmentBankRepository";

export type ExamFramework = "sat" | "act";
export type ExamSectionId = "reading-writing" | "sat-math" | "english" | "act-math" | "reading" | "science";
export type ExamQuestion = {
  id: string; revision: number; familyId: string; framework: ExamFramework; frameworkVersion?: string; section: ExamSectionId;
  domain: string; skill: string; difficulty: "foundation" | "developing" | "challenging"; type: "single-choice" | "numeric-entry";
  stimulusId?: string; stimulusRevision?: number; prompt: string; options?: string[]; optionIds?: string[]; optionOrderPolicy?: "randomize" | "fixed";
  procedural?: { familyId: string; familyRevision: number; seed: number; values: Record<string, number | string> };
  answer: number; tolerance?: number; explanation: string; publicationStatus?: "published" | "retired" | "draft";
  provenance: { kind: "original"; rights: string; reviewStatus: "deterministic-checked" | "editorial-review-needed" | "legacy-unverified" };
};

export type ExamStimulus = { id: string; revision?: number; title: string; kind: "passage" | "table"; body: string; rows?: Array<[string, string, string]> };

const sectionDocuments = [actMath, actEnglish, actReading, actScience, satMath, satReadingWriting] as unknown as SectionDocument[];
export const examStimuli: ExamStimulus[] = [...new Map(sectionDocuments.flatMap(document => document.stimuli.map(stimulus => [`${stimulus.id}@1`, toExamStimulus(stimulus)]))).values()];
export const examQuestionRevisions: ExamQuestion[] = sectionDocuments.flatMap(document => document.questions.map(toExamQuestion));
export const examQuestionBank: ExamQuestion[] = examQuestionRevisions.filter(question => question.publicationStatus === "published");

export function getExamQuestionRevision(questionId: string, revision: number) {
  return examQuestionRevisions.find(question => question.id === questionId && question.revision === revision);
}
