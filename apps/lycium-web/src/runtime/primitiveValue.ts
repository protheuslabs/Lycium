export const PRIMITIVE_WEIGHTS = {
  computing: 25, applicability: 20, composition: 15, effort: 15,
  programmability: 10, portability: 10, strategy: 5,
} as const;

export type PrimitiveDimension = keyof typeof PRIMITIVE_WEIGHTS;
export type PrimitiveScores = Record<PrimitiveDimension, number>;
export type PrimitiveLevel = "P0" | "P1" | "P2" | "P3" | "P4" | "P5";
export const PRIMITIVE_CATEGORIES = [
  "Computing and execution", "Storage and data", "Communication",
  "Interface and rendering", "Intelligence", "Media and signal processing",
  "Knowledge and reasoning", "Automation and orchestration", "Security and reliability",
] as const;
export type PrimitiveCategory = typeof PRIMITIVE_CATEGORIES[number];
export type CapabilityState = "planned" | "implemented locally" | "verified locally" | "reused" | "extracted" | "independently portable";
export interface PrimitiveCapability {
  id: string;
  description: string;
  category: PrimitiveCategory;
  owner: string;
  paths: string[];
  interfaces: string[];
  contract: string;
  runtime: string;
  dependencies: string[];
  origin: "internal" | "dependency" | "integration";
  state: CapabilityState;
  evidence: string[];
  limitations: string[];
  consumers: string[];
  potentialConsumers: string[];
  portability: string;
}
export interface PrimitiveAssessment {
  toolId: string;
  assessedAt: string;
  confidence: "low" | "medium" | "high";
  realized: PrimitiveScores;
  potential: PrimitiveScores;
  rationale: string;
  opportunities: string[];
  limitations: string[];
  capabilities: PrimitiveCapability[];
}

export function primitiveScore(scores: PrimitiveScores): number {
  const keys = Object.keys(PRIMITIVE_WEIGHTS) as PrimitiveDimension[];
  if (keys.some(key => !Number.isInteger(scores[key]) || scores[key] < 0 || scores[key] > 5)) {
    throw new Error("Primitive dimension scores must be integers from 0 to 5.");
  }
  return Math.round(keys.reduce((sum, key) => sum + scores[key] * PRIMITIVE_WEIGHTS[key] / 5, 0));
}

export function primitiveLevel(score: number, coreVerified = false): PrimitiveLevel {
  if (!Number.isFinite(score) || score < 0 || score > 100) throw new Error("Invalid primitive score.");
  if (score >= 90 && coreVerified) return "P5";
  if (score >= 70) return "P4";
  if (score >= 50) return "P3";
  if (score >= 30) return "P2";
  if (score >= 15) return "P1";
  return "P0";
}
