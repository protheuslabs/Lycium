export type SortingAlgorithm = "bubble" | "selection" | "insertion";
export type SortingStep = { values: number[]; active: number[]; comparisons: number };

/** Each frame retains all input values. Insertion uses adjacent swaps rather than a hidden temporary value. */
export function sortingSteps(values: readonly number[], algorithm: SortingAlgorithm): SortingStep[] {
  const a = [...values];
  const steps: SortingStep[] = [{ values: [...a], active: [], comparisons: 0 }];
  let comparisons = 0;
  const frame = (active: number[]) => steps.push({ values: [...a], active, comparisons });
  const swap = (i: number, j: number) => { [a[i], a[j]] = [a[j]!, a[i]!]; };
  if (algorithm === "bubble") {
    for (let i = 0; i < a.length; i++) for (let j = 0; j < a.length - i - 1; j++) {
      comparisons++;
      if (a[j]! > a[j + 1]!) swap(j, j + 1);
      frame([j, j + 1]);
    }
  } else if (algorithm === "selection") {
    for (let i = 0; i < a.length; i++) {
      let min = i;
      for (let j = i + 1; j < a.length; j++) {
        comparisons++;
        frame([min, j]);
        if (a[j]! < a[min]!) min = j;
      }
      if (min !== i) { swap(i, min); frame([i, min]); }
    }
  } else {
    for (let i = 1; i < a.length; i++) for (let j = i; j > 0; j--) {
      comparisons++;
      const exchange = a[j - 1]! > a[j]!;
      if (exchange) swap(j - 1, j);
      frame([j - 1, j]);
      if (!exchange) break;
    }
  }
  frame([]);
  return steps;
}
