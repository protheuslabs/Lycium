import { proceduralReleases } from "../../../../../assessment-bank/v1/procedural";
import { compileProblemType } from "../Practice/problemAuthoring";
import { generateConversionProblem } from "../Practice/conversionRuntime";
import { createSectionForm } from "./examPrepEngine";
import type { ExamQuestion } from "./examPrepBank";

export type ProceduralSnapshot = {
  familyId: string;
  familyRevision: number;
  seed: number;
  values: Record<string, number | string>;
};

type PublishedFamily = (typeof proceduralReleases)[number]["families"][number];
const latestFamilies = new Map<string, PublishedFamily>();
const familyRevisions = new Map<string, PublishedFamily>();
for (const release of proceduralReleases) {
  for (const entry of release.families) {
    familyRevisions.set(`${entry.definition.id}@${entry.revision}`, entry);
    const previous = latestFamilies.get(entry.definition.id);
    if (!previous || entry.revision > previous.revision) latestFamilies.set(entry.definition.id, entry);
  }
}
export const proceduralFamilies = [...latestFamilies.values()].map(entry => ({
  ...entry,
  compiled: compileProblemType(entry.definition),
}));

export function generateProceduralQuestion(familyId: string, seed: number, revision?: number): ExamQuestion {
  const entry = revision === undefined ? proceduralFamilies.find(item => item.definition.id === familyId) : familyRevisions.get(`${familyId}@${revision}`);
  if (!entry) throw new Error("Unknown published question family.");
  const compiled = "compiled" in entry ? entry.compiled as ReturnType<typeof compileProblemType> : compileProblemType(entry.definition);
  const instance = generateConversionProblem(compiled, seed);
  const interaction = instance.interactions[0];
  if (instance.interactions.length !== 1 || interaction?.type !== "numeric") {
    throw new Error("This family does not support numeric assessment practice.");
  }
  const alignment = compiled.metadata?.assessment;
  if (!alignment || !["sat-math", "act-math"].includes(alignment.section)) throw new Error("Invalid mathematics alignment.");
  if (interaction.precision.type !== "decimal-places") throw new Error("Unsupported precision.");
  const digits = interaction.precision.digits;
  const render = (template: string) => template.replace(/\{([A-Za-z][A-Za-z0-9_-]*)\}/g, (_, key: string) => {
    const value = instance.values[key];
    if (value === undefined) throw new Error(`Unknown template value: ${key}`);
    return typeof value === "number" ? String(Number(value.toPrecision(10))) : value;
  });
  const solution = compiled.metadata?.workedSolution;
  if (!solution) throw new Error("A published family requires a worked solution.");
  const snapshot: ProceduralSnapshot = { familyId, familyRevision: entry.revision, seed, values: instance.values };
  return {
    id: `${familyId}@${entry.revision}:${seed}`, revision: entry.revision, familyId,
    framework: alignment.framework === "SAT" ? "sat" : "act",
    section: alignment.section as "sat-math" | "act-math", frameworkVersion: alignment.frameworkVersion,
    domain: alignment.domain, skill: alignment.skillId,
    difficulty: entry.definition.difficulty <= 2 ? "foundation" : entry.definition.difficulty <= 3 ? "developing" : "challenging",
    type: "numeric-entry",
    prompt: instance.prompt + (digits ? ` Round your answer to ${digits} decimal place${digits === 1 ? "" : "s"}.` : ""),
    answer: interaction.expected, tolerance: digits ? 0.5 * 10 ** -digits : 0,
    explanation: render(solution), procedural: snapshot,
    provenance: { kind: "original", rights: "lycium-original", reviewStatus: "deterministic-checked" },
  };
}

export function createProceduralPractice(familyId: string, seed: number, count = 4) {
  if (!Number.isInteger(count) || count < 1 || count > 20) throw new Error("Invalid practice question count.");
  const first = generateProceduralQuestion(familyId, seed);
  const questions: ExamQuestion[] = [];
  const prompts = new Set<string>();
  for (let offset = 0; offset < 1000 && questions.length < count; offset++) {
    const question = generateProceduralQuestion(familyId, (seed + offset) >>> 0);
    if (!prompts.has(question.prompt)) { questions.push(question); prompts.add(question.prompt); }
  }
  if (questions.length !== count) throw new Error("This family cannot provide enough distinct questions.");
  const form = createSectionForm(first.framework, first.section, seed, [], questions, [], count);
  return { ...form, id: `generated-${familyId}-${seed}`, title: `${familyId.replace(/^(sat|act)-/, "").replace(/-/g, " ")} · Generated practice`,
    notice: "Fresh deterministic instances from one published family. Difficulty is author-estimated.",
    proceduralFamilyId: familyId };
}
