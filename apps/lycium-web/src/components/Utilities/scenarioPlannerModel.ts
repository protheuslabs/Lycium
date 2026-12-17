export function weightedScenarioOutcome(scenarios: readonly { probability: number; outcome: number }[]) {
  if (scenarios.some(s => !Number.isFinite(s.probability) || s.probability < 0 || s.probability > 100 || !Number.isFinite(s.outcome))) return null;
  const total = scenarios.reduce((sum, s) => sum + s.probability, 0);
  if (!total) return null;
  const expected = scenarios.reduce((sum, s) => sum + s.probability / total * s.outcome, 0);
  return Number.isFinite(expected) ? { total, expected } : null;
}
