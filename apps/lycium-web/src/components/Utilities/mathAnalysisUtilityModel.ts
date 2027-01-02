export type NumericMatrix = number[][];
export type LinearSystemResult = { kind: "unique"; solution: number[] } | { kind: "infinite" } | { kind: "none" };

/** Resize a square augmented system without moving its constants into coefficient columns. */
export function resizeAugmentedGrid(grid: string[][], nextSize: number): string[][] {
  const previousSize = grid.length;
  return Array.from({ length: nextSize }, (_, row) => [
    ...Array.from({ length: nextSize }, (_, column) =>
      row < previousSize && column < previousSize ? grid[row]![column]! : row === column ? "1" : "0"),
    row < previousSize ? grid[row]![previousSize]! : "0",
  ]);
}

function validateMatrix(matrix: NumericMatrix) {
  if (!matrix.length || matrix.length > 8 || !matrix[0]?.length || matrix[0]!.length > 8) throw new Error("Matrix dimensions must be between 1 and 8.");
  const columns = matrix[0]!.length;
  if (matrix.some(row => row.length !== columns || row.some(value => !Number.isFinite(value)))) throw new Error("Enter a rectangular matrix of finite numbers.");
}

export function parseNumericMatrix(input: string): NumericMatrix {
  const rows = input.trim().split(/[;\n]+/).map(row => row.trim()).filter(Boolean);
  if (!rows.length) throw new Error("Enter matrix rows separated by semicolons.");
  const matrix = rows.map(row => row.split(",").map(value => {
    if (!value.trim()) throw new Error("Every matrix cell needs a value.");
    const number = Number(value);
    if (!Number.isFinite(number)) throw new Error("Matrix cells must be finite numbers.");
    return number;
  }));
  validateMatrix(matrix);
  return matrix;
}

export function solveLinearSystem(augmented: NumericMatrix): LinearSystemResult {
  if (!augmented.length || augmented.length > 8 || augmented.some(row => row.length !== augmented.length + 1)) throw new Error("Use an n × (n + 1) augmented matrix for a system of 1–8 equations.");
  if (augmented.some(row => row.some(value => !Number.isFinite(value)))) throw new Error("All system entries must be finite numbers.");
  if (augmented.some(row => row.slice(0, -1).every(value => value === 0) && row.at(-1) !== 0)) return { kind: "none" };
  const matrix = augmented.map(row => {
    const rowScale = Math.max(...row.slice(0, -1).map(Math.abs));
    if (!rowScale) return [...row];
    const scaled = row.map(value => value / rowScale);
    if (scaled.some(value => !Number.isFinite(value))) throw new Error("The system solution is outside the supported numeric range.");
    return scaled;
  });
  const variableCount = matrix.length;
  const tolerance = 1e-12;
  let pivotRow = 0;
  for (let column = 0; column < variableCount && pivotRow < variableCount; column++) {
    let best = pivotRow;
    for (let row = pivotRow + 1; row < variableCount; row++) if (Math.abs(matrix[row]![column]!) > Math.abs(matrix[best]![column]!)) best = row;
    if (Math.abs(matrix[best]![column]!) <= tolerance) continue;
    [matrix[pivotRow], matrix[best]] = [matrix[best]!, matrix[pivotRow]!];
    const divisor = matrix[pivotRow]![column]!;
    for (let cell = column; cell <= variableCount; cell++) matrix[pivotRow]![cell] /= divisor;
    for (let row = 0; row < variableCount; row++) {
      if (row === pivotRow) continue;
      const factor = matrix[row]![column]!;
      for (let cell = column; cell <= variableCount; cell++) matrix[row]![cell] -= factor * matrix[pivotRow]![cell]!;
    }
    pivotRow++;
  }
  for (const row of matrix) {
    if (row.slice(0, variableCount).every(value => Math.abs(value) <= tolerance) && Math.abs(row[variableCount]!) > tolerance) return { kind: "none" };
  }
  if (pivotRow < variableCount) return { kind: "infinite" };
  const solution = Array<number>(variableCount);
  for (const row of matrix) {
    const pivot = row.slice(0, variableCount).findIndex(value => Math.abs(value) > 0.5);
    if (pivot >= 0) solution[pivot] = row[variableCount]!;
  }
  if (solution.some(value => !Number.isFinite(value))) throw new Error("The solution is outside the supported numeric range.");
  return { kind: "unique", solution };
}

export function matrixAdd(a: NumericMatrix, b: NumericMatrix, subtract = false): NumericMatrix {
  validateMatrix(a); validateMatrix(b);
  if (a.length !== b.length || a[0]!.length !== b[0]!.length) throw new Error("Matrix addition requires matching dimensions.");
  const result = a.map((row, i) => row.map((value, j) => value + (subtract ? -b[i]![j]! : b[i]![j]!)));
  if (result.some(row => row.some(value => !Number.isFinite(value)))) throw new Error("The result is outside the supported numeric range.");
  return result;
}

export function matrixMultiply(a: NumericMatrix, b: NumericMatrix): NumericMatrix {
  validateMatrix(a); validateMatrix(b);
  if (a[0]!.length !== b.length) throw new Error("Columns of the first matrix must equal rows of the second.");
  const result = a.map(row => b[0]!.map((_, column) => row.reduce((sum, value, index) => sum + value * b[index]![column]!, 0)));
  if (result.some(row => row.some(value => !Number.isFinite(value)))) throw new Error("The product is outside the supported numeric range.");
  return result;
}

export function matrixTranspose(matrix: NumericMatrix): NumericMatrix {
  validateMatrix(matrix);
  return matrix[0]!.map((_, column) => matrix.map(row => row[column]!));
}

export function matrixDeterminant(matrix: NumericMatrix): number {
  validateMatrix(matrix);
  if (matrix.length !== matrix[0]!.length) throw new Error("Determinants require a square matrix.");
  const work = matrix.map(row => [...row]), n = work.length;
  const scales = work.map(row => Math.max(...row.map(Math.abs)));
  const tolerance = 1e-12;
  let determinant = 1;
  for (let column = 0; column < n; column++) {
    let pivot = column;
    const relativePivot = (row: number) => scales[row] ? Math.abs(work[row]![column]!) / scales[row]! : 0;
    for (let row = column + 1; row < n; row++) if (relativePivot(row) > relativePivot(pivot)) pivot = row;
    if (relativePivot(pivot) <= tolerance) return 0;
    if (pivot !== column) {
      [work[pivot], work[column]] = [work[column]!, work[pivot]!];
      [scales[pivot], scales[column]] = [scales[column]!, scales[pivot]!];
      determinant *= -1;
    }
    const value = work[column]![column]!;
    determinant *= value;
    for (let row = column + 1; row < n; row++) {
      const factor = work[row]![column]! / value;
      for (let cell = column + 1; cell < n; cell++) work[row]![cell] -= factor * work[column]![cell]!;
    }
  }
  if (!Number.isFinite(determinant)) throw new Error("The determinant is outside the supported numeric range.");
  return determinant;
}

export function matrixInverse(matrix: NumericMatrix): NumericMatrix {
  validateMatrix(matrix);
  if (matrix.length !== matrix[0]!.length) throw new Error("Only square matrices can be inverted.");
  const n = matrix.length, work = matrix.map((row, index) => [...row, ...Array.from({ length: n }, (_, column) => Number(index === column))]);
  const scales = matrix.map(row => Math.max(...row.map(Math.abs)));
  const tolerance = 1e-12;
  for (let column = 0; column < n; column++) {
    let pivot = column;
    const relativePivot = (row: number) => scales[row] ? Math.abs(work[row]![column]!) / scales[row]! : 0;
    for (let row = column + 1; row < n; row++) if (relativePivot(row) > relativePivot(pivot)) pivot = row;
    if (relativePivot(pivot) <= tolerance) throw new Error("This matrix is singular and has no inverse.");
    [work[column], work[pivot]] = [work[pivot]!, work[column]!];
    [scales[column], scales[pivot]] = [scales[pivot]!, scales[column]!];
    const divisor = work[column]![column]!;
    for (let cell = 0; cell < 2 * n; cell++) work[column]![cell] /= divisor;
    for (let row = 0; row < n; row++) {
      if (row === column) continue;
      const factor = work[row]![column]!;
      for (let cell = 0; cell < 2 * n; cell++) work[row]![cell] -= factor * work[column]![cell]!;
    }
  }
  const inverse = work.map(row => row.slice(n));
  if (inverse.some(row => row.some(value => !Number.isFinite(value)))) throw new Error("The inverse is outside the supported numeric range.");
  return inverse;
}

export type Vector3 = [number, number, number];
function validateVector(vector: Vector3) { if (vector.length !== 3 || vector.some(value => !Number.isFinite(value))) throw new Error("Vectors require three finite components."); }
export function vectorMagnitude(vector: Vector3) {
  validateVector(vector);
  const magnitude = Math.hypot(...vector);
  if (!Number.isFinite(magnitude)) throw new Error("The vector magnitude is outside the supported numeric range.");
  return magnitude;
}
/** Keep one shared pixel scale and project after rescaling to avoid overflow. */
export function projectVectors(vectors: Vector3[]): Array<[number, number]> {
  const componentMax = Math.max(0, ...vectors.flatMap(vector => vector.map(Math.abs)));
  if (componentMax === 0) return vectors.map(() => [0, 0]);
  const projected = vectors.map(([x, y, z]) => [x / componentMax - 0.45 * (z / componentMax),
    y / componentMax - 0.35 * (z / componentMax)] as [number, number]);
  const extent = Math.max(...projected.flatMap(pair => pair.map(Math.abs)));
  if (extent === 0) return projected.map(() => [0, 0]);
  return projected.map(([x, y]) => [x / extent * 86, y / extent * 86]);
}
export function normalizeVector(vector: Vector3): Vector3 {
  validateVector(vector);
  const scale = Math.max(...vector.map(Math.abs));
  if (scale === 0) throw new Error("The zero vector cannot be normalized.");
  const scaled = vector.map(value => value / scale);
  const magnitude = Math.hypot(...scaled);
  return scaled.map(value => value / magnitude) as Vector3;
}
export function dotProduct(a: Vector3, b: Vector3) { validateVector(a); validateVector(b); const result = a.reduce((sum, value, index) => sum + value * b[index]!, 0); if (!Number.isFinite(result)) throw new Error("The dot product is outside the supported numeric range."); return result; }
export function crossProduct(a: Vector3, b: Vector3): Vector3 {
  validateVector(a); validateVector(b);
  const result: Vector3 = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  if (result.some(value => !Number.isFinite(value))) throw new Error("The cross product is outside the supported numeric range.");
  return result;
}
export function vectorAngleDegrees(a: Vector3, b: Vector3) {
  const first = normalizeVector(a), second = normalizeVector(b);
  return Math.atan2(Math.hypot(...crossProduct(first, second)), dotProduct(first, second)) * 180 / Math.PI;
}

export function parseNumberList(input: string, maxItems = 10000) {
  const tokens = input.trim().split(/[\s,;]+/).filter(Boolean);
  if (!tokens.length || tokens.length > maxItems) throw new Error(`Enter between 1 and ${maxItems.toLocaleString()} values.`);
  const values = tokens.map(Number);
  if (values.some(value => !Number.isFinite(value))) throw new Error("All values must be finite numbers.");
  return values;
}

function median(values: number[]) {
  const middle = Math.floor(values.length / 2);
  return values.length % 2 ? values[middle]! : values[middle - 1]! / 2 + values[middle]! / 2;
}
export function descriptiveStatistics(values: number[]) {
  if (!values.length || values.length > 10000 || values.some(value => !Number.isFinite(value))) throw new Error("Enter 1–10,000 finite data values.");
  const sorted = [...values].sort((a, b) => a - b);
  const mean = sorted.reduce((sum, value) => sum + value / sorted.length, 0);
  const squaredError = sorted.reduce((sum, value) => sum + (value - mean) ** 2 / sorted.length, 0);
  if (!Number.isFinite(mean) || !Number.isFinite(squaredError)) throw new Error("These values exceed the supported calculation range.");
  const sampleVariance = sorted.length > 1 ? squaredError * (sorted.length / (sorted.length - 1)) : null;
  if (sampleVariance !== null && !Number.isFinite(sampleVariance)) throw new Error("These values exceed the supported calculation range.");
  const counts = new Map<number, number>();
  for (const value of sorted) counts.set(value, (counts.get(value) ?? 0) + 1);
  const maxCount = Math.max(...counts.values());
  const modes = maxCount > 1 ? [...counts].filter(([, count]) => count === maxCount).map(([value]) => value) : [];
  const lower = sorted.length % 2 ? sorted.slice(0, Math.floor(sorted.length / 2)) : sorted.slice(0, sorted.length / 2);
  const upper = sorted.length % 2 ? sorted.slice(Math.ceil(sorted.length / 2)) : sorted.slice(sorted.length / 2);
  return { count: sorted.length, mean, median: median(sorted), modes, variance: squaredError, standardDeviation: Math.sqrt(squaredError), sampleVariance, sampleStandardDeviation: sampleVariance === null ? null : Math.sqrt(sampleVariance), minimum: sorted[0]!, q1: lower.length ? median(lower) : sorted[0]!, q3: upper.length ? median(upper) : sorted[0]!, maximum: sorted.at(-1)! };
}

export type DistributionKind = "normal" | "binomial" | "poisson" | "exponential" | "uniform";
export type DistributionInputs = Record<string, number>;
export type DistributionResult = { mainLabel: string; mainValue: number; secondaryLabel: string; secondaryValue: number; mean: number; variance: number };
function checkedDistributionResult(result: DistributionResult): DistributionResult {
  if (Object.values(result).some(value => typeof value === "number" && !Number.isFinite(value))) throw new Error("The distribution result is outside the supported numeric range.");
  return result;
}

function positiveInteger(value: number, name: string, max = 10000) {
  if (!Number.isInteger(value) || value < 0 || value > max) throw new Error(`${name} must be an integer from 0 to ${max}.`);
}
function binomialLogMass(n: number, p: number, k: number) {
  if (p === 0) return k === 0 ? 0 : -Infinity;
  if (p === 1) return k === n ? 0 : -Infinity;
  let logCombination = 0;
  for (let index = 1; index <= Math.min(k, n - k); index++) logCombination += Math.log(n - Math.min(k, n - k) + index) - Math.log(index);
  return logCombination + k * Math.log(p) + (n - k) * Math.log1p(-p);
}
const binomialMass = (n: number, p: number, k: number) => Math.exp(binomialLogMass(n, p, k));
const binomialLogRatio = (n: number, p: number, index: number) => Math.log(n - index + 1) - Math.log(index) + Math.log(p) - Math.log1p(-p);
/** Sum discrete masses using one log-space recurrence instead of rebuilding each factorial. */
function discreteCumulative(k: number, firstLogMass: number, logRatio: (index: number) => number) {
  let logMass = firstLogMass, total = Math.exp(logMass);
  for (let index = 1; index <= k; index++) {
    logMass += logRatio(index);
    total += Math.exp(logMass);
  }
  return Math.min(1, total);
}
function poissonLogMass(rate: number, k: number) {
  if (rate === 0) return k === 0 ? 0 : -Infinity;
  let logFactorial = 0;
  for (let index = 2; index <= k; index++) logFactorial += Math.log(index);
  return -rate + k * Math.log(rate) - logFactorial;
}
const poissonMass = (rate: number, k: number) => Math.exp(poissonLogMass(rate, k));
function normalCdf(z: number) {
  const absolute = Math.abs(z), t = 1 / (1 + 0.2316419 * absolute);
  const density = Math.exp(-absolute * absolute / 2) / Math.sqrt(2 * Math.PI);
  const tail = density * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z >= 0 ? 1 - tail : tail;
}

export function calculateDistribution(kind: DistributionKind, input: DistributionInputs): DistributionResult {
  const requireFinite = (key: string) => {
    const value = input[key];
    if (!Number.isFinite(value)) throw new Error(`${key} must be a finite number.`);
    return value!;
  };
  if (kind === "normal") {
    const mean = requireFinite("mean"), sd = requireFinite("sd"), x = requireFinite("x");
    if (sd <= 0) throw new Error("Standard deviation must be greater than zero.");
    const z = (x - mean) / sd;
    return checkedDistributionResult({ mainLabel: "Probability density f(x)", mainValue: Math.exp(-z * z / 2) / (sd * Math.sqrt(2 * Math.PI)), secondaryLabel: "Cumulative probability P(X ≤ x)", secondaryValue: normalCdf(z), mean, variance: sd * sd });
  }
  if (kind === "binomial") {
    const n = requireFinite("n"), p = requireFinite("p"), k = requireFinite("k");
    positiveInteger(n, "Number of trials"); positiveInteger(k, "Successes");
    if (n < 1 || p < 0 || p > 1 || k > n) throw new Error("Use at least one trial, probability 0–1, and successes no greater than trials.");
    const cumulative = p === 0 || k === n ? 1 : p === 1 ? 0 : discreteCumulative(k, n * Math.log1p(-p), index => binomialLogRatio(n, p, index));
    return checkedDistributionResult({ mainLabel: "Probability P(X = k)", mainValue: binomialMass(n, p, k), secondaryLabel: "Cumulative P(X ≤ k)", secondaryValue: Math.min(1, cumulative), mean: n * p, variance: n * p * (1 - p) });
  }
  if (kind === "poisson") {
    const rate = requireFinite("rate"), k = requireFinite("k");
    positiveInteger(k, "Event count");
    if (rate < 0 || rate > 700) throw new Error("Rate must be between 0 and 700 for stable probability calculations.");
    const cumulative = rate === 0 ? 1 : discreteCumulative(k, -rate, index => Math.log(rate) - Math.log(index));
    return checkedDistributionResult({ mainLabel: "Probability P(X = k)", mainValue: poissonMass(rate, k), secondaryLabel: "Cumulative P(X ≤ k)", secondaryValue: Math.min(1, cumulative), mean: rate, variance: rate });
  }
  if (kind === "exponential") {
    const rate = requireFinite("rate"), x = requireFinite("x");
    if (rate <= 0 || x < 0) throw new Error("Rate must be positive and x must be non-negative.");
    return checkedDistributionResult({ mainLabel: "Probability density f(x)", mainValue: rate * Math.exp(-rate * x), secondaryLabel: "Cumulative probability P(X ≤ x)", secondaryValue: -Math.expm1(-rate * x), mean: 1 / rate, variance: 1 / (rate * rate) });
  }
  const minimum = requireFinite("minimum"), maximum = requireFinite("maximum"), x = requireFinite("x");
  if (maximum <= minimum) throw new Error("Maximum must be greater than minimum.");
  return checkedDistributionResult({ mainLabel: "Probability density f(x)", mainValue: x < minimum || x > maximum ? 0 : 1 / (maximum - minimum), secondaryLabel: "Cumulative probability P(X ≤ x)", secondaryValue: x <= minimum ? 0 : x >= maximum ? 1 : (x - minimum) / (maximum - minimum), mean: minimum / 2 + maximum / 2, variance: (maximum - minimum) ** 2 / 12 });
}

export type DistributionChartPoint = { x: number; y: number; shaded: boolean; highlight?: boolean };
export type DistributionChartData = {
  discrete: boolean;
  cutoff: number;
  xMin: number;
  xMax: number;
  yMax: number;
  points: DistributionChartPoint[];
};

export function buildDistributionChart(kind: DistributionKind, input: DistributionInputs): DistributionChartData {
  calculateDistribution(kind, input);
  if (kind === "normal") {
    const mean = input.mean!, sd = input.sd!, x = input.x!;
    const xMin = Math.min(mean - 4 * sd, x - 0.5 * sd);
    const xMax = Math.max(mean + 4 * sd, x + 0.5 * sd);
    const steps = 64;
    const points = Array.from({ length: steps + 1 }, (_, i) => {
      const xi = xMin + (xMax - xMin) * (i / steps);
      const z = (xi - mean) / sd;
      return { x: xi, y: Math.exp(-z * z / 2) / (sd * Math.sqrt(2 * Math.PI)), shaded: xi <= x };
    });
    return { discrete: false, cutoff: x, xMin, xMax, yMax: Math.max(...points.map(p => p.y), 1e-9), points };
  }
  if (kind === "exponential") {
    const rate = input.rate!, x = input.x!;
    const xMin = 0, xMax = Math.max(5 / rate, x * 1.25, 1 / rate);
    const steps = 64;
    const points = Array.from({ length: steps + 1 }, (_, i) => {
      const xi = xMin + (xMax - xMin) * (i / steps);
      return { x: xi, y: rate * Math.exp(-rate * xi), shaded: xi <= x };
    });
    return { discrete: false, cutoff: x, xMin, xMax, yMax: Math.max(...points.map(p => p.y), 1e-9), points };
  }
  if (kind === "uniform") {
    const minimum = input.minimum!, maximum = input.maximum!, x = input.x!;
    const span = maximum - minimum;
    const pad = span * 0.2;
    const xMin = Math.min(minimum - pad, x - pad * 0.5);
    const xMax = Math.max(maximum + pad, x + pad * 0.5);
    const height = 1 / span;
    const clampedX = Math.max(minimum, Math.min(maximum, x));
    const xs = [xMin, minimum, minimum, clampedX, maximum, maximum, xMax];
    const ys = [0, 0, height, height, height, 0, 0];
    const points = xs.map((xi, idx) => ({ x: xi, y: ys[idx]!, shaded: idx >= 2 && idx <= 3 && x >= minimum }));
    return { discrete: false, cutoff: x, xMin, xMax, yMax: height * 1.15, points };
  }
  if (kind === "binomial") {
    const n = input.n!, p = input.p!, k = input.k!;
    const mean = n * p, sd = Math.sqrt(n * p * (1 - p));
    const lo = n <= 30 ? 0 : Math.max(0, Math.min(k, Math.floor(mean - 4 * sd)));
    const hi = n <= 30 ? n : Math.min(n, Math.max(k, Math.ceil(mean + 4 * sd)));
    const points: DistributionChartPoint[] = [];
    let logMass = binomialLogMass(n, p, lo);
    for (let i = lo; i <= hi; i += 1) {
      if (i > lo && p > 0 && p < 1) logMass += binomialLogRatio(n, p, i);
      const y = p === 0 || p === 1 ? binomialMass(n, p, i) : Math.exp(logMass);
      points.push({ x: i, y, shaded: i <= k, highlight: i === k });
    }
    return { discrete: true, cutoff: k, xMin: lo - 0.5, xMax: hi + 0.5, yMax: Math.max(...points.map(pt => pt.y), 1e-9), points };
  }
  const rate = input.rate!, k = input.k!;
  const sd = Math.sqrt(Math.max(rate, 1));
  const lo = rate <= 15 ? 0 : Math.max(0, Math.min(k, Math.floor(rate - 4 * sd)));
  const hi = Math.max(k + 2, Math.ceil(rate + 4 * sd), 8);
  const points: DistributionChartPoint[] = [];
  let logMass = poissonLogMass(rate, lo);
  for (let i = lo; i <= hi; i += 1) {
    if (i > lo && rate > 0) logMass += Math.log(rate) - Math.log(i);
    const y = rate === 0 ? poissonMass(rate, i) : Math.exp(logMass);
    points.push({ x: i, y, shaded: i <= k, highlight: i === k });
  }
  return { discrete: true, cutoff: k, xMin: lo - 0.5, xMax: hi + 0.5, yMax: Math.max(...points.map(pt => pt.y), 1e-9), points };
}
