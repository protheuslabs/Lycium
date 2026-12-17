import { parseMultipartDefinition, type MultipartDefinition } from "./multipartGrading";
import { generateProceduralQuestion } from "./proceduralPractice";
import type { ExamQuestion } from "./examPrepBank";
import type { QuizPayload } from "../Quiz/quizTypes";
import { normalizePayload } from "../Quiz/quizNormalization";
import { gradeAtomicDocument, type AtomicRequirements } from "../Atom/atomicValidation";
import { EMPTY_ATOM, parseAtomicDocument, type AtomicDocument } from "../Atom/atomicModel";
import type { EmbedConfig } from "../Embedding/embedProtocol";

export type AssessmentReaderReference = NonNullable<EmbedConfig["libraryReference"]>;
export type AssessmentVideoReference = NonNullable<EmbedConfig["videoReference"]>;

export type AssessmentTask =
  | { id: string; type: "multipart"; title: string; instructions: string; definition: MultipartDefinition }
  | { id: string; type: "generated"; title: string; instructions: string; question: ExamQuestion }
  | { id: string; type: "quiz"; title: string; instructions: string; data: QuizPayload }
  | { id: string; type: "atom"; title: string; instructions: string; initialDocument: AtomicDocument; requirements: AtomicRequirements }
  | { id: string; type: "response"; title: string; instructions: string; prompt: string; required: boolean }
  | { id: string; type: "reader"; title: string; instructions: string; reference: AssessmentReaderReference; required: boolean }
  | { id: string; type: "video"; title: string; instructions: string; reference: AssessmentVideoReference; required: boolean };

export type AssessmentDocument = {
  format: "lycium-assessment";
  version: 1;
  id: string;
  revision: number;
  title: string;
  description: string;
  grading: "graded" | "ungraded";
  passingScore?: number;
  completionPolicy: "all_tasks";
  tasks: AssessmentTask[];
};

export function createAssessmentDocument(title = "Untitled assessment"): AssessmentDocument {
  return { format: "lycium-assessment", version: 1, id: crypto.randomUUID(), revision: 0, title, description: "", grading: "graded", passingScore: 70, completionPolicy: "all_tasks", tasks: [] };
}

export function parseAssessmentDocument(value: unknown): AssessmentDocument {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Assessment document must be an object.");
  const raw = value as Record<string, unknown>;
  const allowedDocumentKeys = new Set(["format", "version", "id", "revision", "title", "description", "grading", "passingScore", "completionPolicy", "tasks"]);
  if (Object.keys(raw).some(key => !allowedDocumentKeys.has(key))) throw new Error("Assessment document contains unsupported properties.");
  if (raw.format !== "lycium-assessment" || raw.version !== 1 || typeof raw.id !== "string" || !raw.id.trim() || !Number.isInteger(raw.revision) || (raw.revision as number) < 0) throw new Error("Unsupported or invalid Lycium assessment document.");
  if (typeof raw.title !== "string" || !raw.title.trim() || raw.title.length > 180 || typeof raw.description !== "string") throw new Error("Assessment title or description is invalid.");
  if (raw.grading !== "graded" && raw.grading !== "ungraded") throw new Error("Assessment grading must be graded or ungraded.");
  if (raw.grading === "ungraded" && raw.passingScore !== undefined) throw new Error("Ungraded assignments cannot define a passing score.");
  if (raw.completionPolicy !== "all_tasks" || !Array.isArray(raw.tasks) || raw.tasks.length < 1 || raw.tasks.length > 100) throw new Error("Assessment must contain 1–100 tasks and use the all_tasks completion policy.");
  if (raw.grading === "graded" && (typeof raw.passingScore !== "number" || !Number.isFinite(raw.passingScore) || raw.passingScore < 0 || raw.passingScore > 100)) throw new Error("A graded assessment requires a passing score from 0 to 100.");
  const ids = new Set<string>();
  const tasks = raw.tasks.map((taskValue, index): AssessmentTask => {
    if (!taskValue || typeof taskValue !== "object" || Array.isArray(taskValue)) throw new Error(`Task ${index + 1} is invalid.`);
    const task = taskValue as Record<string, unknown>;
    const allowedTaskKeys = task.type === "multipart" ? ["id", "type", "title", "instructions", "definition"] : task.type === "generated" ? ["id", "type", "title", "instructions", "question"] : task.type === "quiz" ? ["id", "type", "title", "instructions", "data"]
      : task.type === "atom" ? ["id", "type", "title", "instructions", "initialDocument", "requirements"]
      : task.type === "response" ? ["id", "type", "title", "instructions", "prompt", "required"]
      : task.type === "reader" || task.type === "video" ? ["id", "type", "title", "instructions", "reference", "required"] : [];
    if (!allowedTaskKeys.length || Object.keys(task).some(key => !allowedTaskKeys.includes(key))) throw new Error(`Task ${index + 1} contains unsupported properties.`);
    if (typeof task.id !== "string" || !task.id.trim() || ids.has(task.id) || typeof task.title !== "string" || !task.title.trim() || typeof task.instructions !== "string" || !task.instructions.trim()) throw new Error(`Task ${index + 1} needs a unique ID, title, and instructions.`);
    ids.add(task.id);
    if (task.type === "multipart") return { id: task.id, type: "multipart", title: task.title, instructions: task.instructions, definition: parseMultipartDefinition(task.definition) };
    if (task.type === "generated") {
      const question = task.question as ExamQuestion | undefined;
      const snapshot = question?.procedural;
      if (!snapshot || typeof snapshot.familyId !== "string" || !Number.isInteger(snapshot.familyRevision) ||
          !Number.isInteger(snapshot.seed)) throw new Error(`Generated task ${index + 1} needs a valid family revision and seed.`);
      const canonical = generateProceduralQuestion(snapshot.familyId, snapshot.seed, snapshot.familyRevision);
      const stable = (value: unknown): string => JSON.stringify(value, (_key, item: unknown) =>
        item && typeof item === "object" && !Array.isArray(item)
          ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b))) : item);
      if (stable(question) !== stable(canonical)) throw new Error(`Generated task ${index + 1} does not match its published revision.`);
      return { id: task.id, type: "generated", title: task.title, instructions: task.instructions, question: canonical };
    }
    if (task.type === "quiz") {
      if (!task.data || typeof task.data !== "object") throw new Error(`Quiz task ${index + 1} has no question data.`);
      const data = task.data as QuizPayload, questions = normalizePayload(data);
      if (!questions.length || questions.some(question => question.options.length < 2 || !question.correctAnswers.length || question.correctAnswers.some(answer => answer < 0 || answer >= question.options.length))) throw new Error(`Quiz task ${index + 1} contains an invalid question or answer key.`);
      return { id: task.id, type: "quiz", title: task.title, instructions: task.instructions, data };
    }
    if (task.type === "atom") {
      const initialDocument = parseAtomicDocument(task.initialDocument ?? EMPTY_ATOM);
      const requirements = task.requirements;
      const requirementKeys = ["protons", "neutrons", "electrons", "elementSymbol", "massNumber", "charge", "requirePauli", "requireHund", "requireGroundState"] as const;
      if (!requirements || typeof requirements !== "object" || Array.isArray(requirements) || !Object.keys(requirements).length || Object.keys(requirements).some(key => !requirementKeys.includes(key as typeof requirementKeys[number]))) throw new Error(`Atom task ${index + 1} needs supported deterministic requirements.`);
      const atomicRequirements = requirements as Record<string, unknown>;
      for (const key of ["protons", "neutrons", "electrons", "massNumber", "charge"] as const) {
        const minimum = key === "protons" ? 1 : key === "charge" ? -118 : 0;
        if (atomicRequirements[key] !== undefined && (!Number.isInteger(atomicRequirements[key]) || (atomicRequirements[key] as number) < minimum || (key === "protons" && (atomicRequirements[key] as number) > 118) || ((key === "neutrons" || key === "electrons" || key === "charge") && (atomicRequirements[key] as number) > 118))) throw new Error(`Atom task ${index + 1} has an invalid ${key} requirement.`);
      }
      for (const key of ["requirePauli", "requireHund", "requireGroundState"] as const) if (atomicRequirements[key] !== undefined && typeof atomicRequirements[key] !== "boolean") throw new Error(`Atom task ${index + 1} has an invalid ${key} requirement.`);
      if (atomicRequirements.elementSymbol !== undefined && (typeof atomicRequirements.elementSymbol !== "string" || !atomicRequirements.elementSymbol.trim() || atomicRequirements.elementSymbol.length > 3)) throw new Error(`Atom task ${index + 1} has an invalid element symbol requirement.`);
      if (!requirementKeys.some(key => atomicRequirements[key] !== undefined && (typeof atomicRequirements[key] !== "boolean" || atomicRequirements[key]))) throw new Error(`Atom task ${index + 1} needs at least one active deterministic requirement.`);
      return { id: task.id, type: "atom", title: task.title, instructions: task.instructions, initialDocument, requirements: atomicRequirements as AtomicRequirements };
    }
    if (task.type === "response") {
      if (typeof task.prompt !== "string" || !task.prompt.trim() || typeof task.required !== "boolean") throw new Error(`Written-response task ${index + 1} needs a prompt and required flag.`);
      return { id: task.id, type: "response", title: task.title, instructions: task.instructions, prompt: task.prompt, required: task.required };
    }
    if (task.type === "reader") {
      const reference = task.reference as Record<string, unknown> | null;
      if (!reference || typeof reference !== "object" || Array.isArray(reference) || typeof reference.publicationId !== "string" || !reference.publicationId.trim()) throw new Error(`Reader task ${index + 1} needs a publication identifier.`);
      if (reference.mode !== undefined && !["full", "position", "excerpt"].includes(String(reference.mode))) throw new Error(`Reader task ${index + 1} has an unsupported reading mode.`);
      for (const key of ["startPdfPage", "endPdfPage"] as const) if (reference[key] !== undefined && (!Number.isInteger(reference[key]) || (reference[key] as number) < 1)) throw new Error(`Reader task ${index + 1} has an invalid ${key}.`);
      if (reference.startPdfPage !== undefined && reference.endPdfPage !== undefined && (reference.endPdfPage as number) < (reference.startPdfPage as number)) throw new Error(`Reader task ${index + 1} has an invalid page range.`);
      if (typeof task.required !== "boolean") throw new Error(`Reader task ${index + 1} needs a required flag.`);
      return { id: task.id, type: "reader", title: task.title, instructions: task.instructions, reference: reference as unknown as AssessmentReaderReference, required: task.required };
    }
    if (task.type === "video") {
      const reference = task.reference as Record<string, unknown> | null;
      if (!reference || typeof reference !== "object" || Array.isArray(reference) || typeof reference.url !== "string" || !/^https?:\/\//i.test(reference.url)) throw new Error(`Video task ${index + 1} needs a supported HTTP video URL.`);
      if (reference.mode !== undefined && !["full", "position", "excerpt"].includes(String(reference.mode))) throw new Error(`Video task ${index + 1} has an unsupported viewing mode.`);
      for (const key of ["startSeconds", "endSeconds"] as const) if (reference[key] !== undefined && (!Number.isInteger(reference[key]) || (reference[key] as number) < 0)) throw new Error(`Video task ${index + 1} has an invalid ${key}.`);
      if (reference.startSeconds !== undefined && reference.endSeconds !== undefined && (reference.endSeconds as number) <= (reference.startSeconds as number)) throw new Error(`Video task ${index + 1} has an invalid clip range.`);
      if (typeof task.required !== "boolean") throw new Error(`Video task ${index + 1} needs a required flag.`);
      return { id: task.id, type: "video", title: task.title, instructions: task.instructions, reference: reference as unknown as AssessmentVideoReference, required: task.required };
    }
    throw new Error(`Task ${index + 1} uses an unsupported task type.`);
  });
  return { format: "lycium-assessment", version: 1, id: raw.id, revision: raw.revision as number, title: raw.title, description: raw.description, grading: raw.grading, ...(raw.grading === "graded" ? { passingScore: raw.passingScore as number } : {}), completionPolicy: "all_tasks", tasks };
}

export function gradeAtomTask(document: AtomicDocument, requirements: AtomicRequirements) {
  const result = gradeAtomicDocument(document, requirements);
  return { correct: result.correct, score: result.credit, feedback: result.criteria.map(item => ({ criterion: item.id, correct: item.correct, message: item.message })) };
}

export function serializeAssessment(document: AssessmentDocument) {
  return JSON.stringify(parseAssessmentDocument(document), null, 2);
}
