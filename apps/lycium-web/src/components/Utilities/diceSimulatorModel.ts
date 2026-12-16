export const SUPPORTED_DICE_SIDES = [4, 6, 8, 10, 12, 20, 100] as const;

export function rollDice(count: number, sides: number, random: () => number = Math.random): number[] {
  if (!Number.isInteger(count) || count < 1 || count > 20) throw new Error("Roll between 1 and 20 dice.");
  if (!(SUPPORTED_DICE_SIDES as readonly number[]).includes(sides)) throw new Error("Choose a supported die from d4 to d100.");
  return Array.from({ length: count }, () => {
    const sample = random();
    if (!Number.isFinite(sample) || sample < 0 || sample >= 1) throw new Error("Random source must return a number from 0 (inclusive) to 1 (exclusive).");
    return Math.floor(sample * sides) + 1;
  });
}

export function summarizeRolls(values: readonly number[]) {
  if (!values.length) return { total: 0, mean: 0, frequencies: [] as Array<{ face: number; count: number }> };
  const counts = new Map<number, number>();
  values.forEach(value => counts.set(value, (counts.get(value) ?? 0) + 1));
  return { total: values.reduce((sum, value) => sum + value, 0), mean: values.reduce((sum, value) => sum + value, 0) / values.length, frequencies: [...counts].sort(([a], [b]) => a - b).map(([face, count]) => ({ face, count })) };
}

export function probabilityAtLeast(count: number, sides: number, target: number, modifier = 0): number {
  if (!Number.isInteger(count) || count < 1 || count > 20 || !(SUPPORTED_DICE_SIDES as readonly number[]).includes(sides) ||
      !Number.isInteger(target) || !Number.isInteger(modifier)) throw new Error("Invalid dice probability inputs.");
  let probabilities = [1];
  for (let die = 0; die < count; die++) {
    const next = Array<number>(probabilities.length + sides).fill(0);
    let window = 0;
    for (let total = 1; total < next.length; total++) {
      window += (probabilities[total - 1] ?? 0) - (probabilities[total - sides - 1] ?? 0);
      next[total] = Math.max(0, window / sides);
    }
    probabilities = next;
  }
  return Math.min(1, probabilities.reduce((sum, probability, total) => sum + (total + modifier >= target ? probability : 0), 0));
}
