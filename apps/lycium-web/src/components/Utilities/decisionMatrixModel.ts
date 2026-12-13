export type DecisionCriterion = {
  id: string;
  name: string;
  weight: number; // 1-10
};

export type DecisionOption = {
  id: string;
  name: string;
  scores: Record<string, number>; // criterionId -> 0–10
};

export function decisionScaleValue(value: number, minimum: 0 | 1) {
  if (!Number.isFinite(value)) return minimum;
  return Math.min(10, Math.max(minimum, Math.round(value)));
}

export function scoreDecisionOptions(
  criteria: DecisionCriterion[],
  options: DecisionOption[],
): Array<{ option: DecisionOption; weightedScore: number; maxPossible: number; percent: number }> {
  const totalWeight = criteria.reduce((sum, c) => sum + decisionScaleValue(c.weight, 1), 0);
  const maxPossible = totalWeight * 10;
  return options
    .map((option) => {
      const weightedScore = criteria.reduce((sum, c) => {
        const s = decisionScaleValue(option.scores[c.id] ?? 0, 0);
        return sum + s * decisionScaleValue(c.weight, 1);
      }, 0);
      const percent = maxPossible > 0 ? Math.round((weightedScore / maxPossible) * 100) : 0;
      return { option, weightedScore, maxPossible, percent };
    })
    .sort((a, b) => b.weightedScore - a.weightedScore);
}
