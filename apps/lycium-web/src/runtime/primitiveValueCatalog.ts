import rawAssessments from "../../../../docs/tools/primitive-value/assessments.json";
import { primitiveLevel, primitiveScore, type PrimitiveAssessment } from "./primitiveValue";

export const PRIMITIVE_ASSESSMENTS = rawAssessments as PrimitiveAssessment[];
export const PRIMITIVE_BY_TOOL = new Map(PRIMITIVE_ASSESSMENTS.map(item => [item.toolId, item]));

export function primitiveSummary(toolId: string) {
  const assessment = PRIMITIVE_BY_TOOL.get(toolId);
  if (!assessment) return null;
  const realized = primitiveScore(assessment.realized);
  const potential = primitiveScore(assessment.potential);
  return {
    assessment, realized, potential,
    realizedLevel: primitiveLevel(realized),
    // P5 here is a projection contingent on future independent verification.
    potentialLevel: primitiveLevel(potential, true),
    gap: potential - realized,
  };
}
