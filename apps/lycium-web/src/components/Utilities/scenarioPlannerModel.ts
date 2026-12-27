export function weightedScenarioOutcome(scenarios: readonly { probability: number; outcome: number }[]) {
  if (scenarios.some(s => !Number.isFinite(s.probability) || s.probability < 0 || s.probability > 100 || !Number.isFinite(s.outcome))) return null;
  const total = scenarios.reduce((sum, s) => sum + s.probability, 0);
  if (!total) return null;
  const expected = scenarios.reduce((sum, s) => sum + s.probability / total * s.outcome, 0);
  return Number.isFinite(expected) ? { total, expected } : null;
}

export function scenarioRisk(scenarios: readonly { probability: number; outcome: number }[]) {
  const estimate = weightedScenarioOutcome(scenarios);
  if (!estimate) return null;
  const possible = scenarios.filter(s => s.probability > 0);
  return {
    minimum: possible.reduce((min, s) => Math.min(min, s.outcome), Infinity),
    maximum: possible.reduce((max, s) => Math.max(max, s.outcome), -Infinity),
    lossProbability: possible.reduce((sum, s) => sum + (s.outcome < 0 ? s.probability / estimate.total * 100 : 0), 0),
  };
}
