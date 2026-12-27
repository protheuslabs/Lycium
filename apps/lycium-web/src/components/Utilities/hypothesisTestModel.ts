export type HypothesisTestKind = "one-sample-t" | "one-sample-z" | "two-sample-t" | "proportion-z" | "chi-square-gof";
export type TailMode = "two-sided" | "less" | "greater";

export type HypothesisTestInput = {
  kind: HypothesisTestKind;
  tail: TailMode;
  alpha: number;
  // one-sample t / z
  sampleMean?: number;
  nullMean?: number;
  sampleSd?: number;
  sampleSize?: number;
  // two-sample Welch t
  mean1?: number;
  sd1?: number;
  n1?: number;
  mean2?: number;
  sd2?: number;
  n2?: number;
  // one-proportion z
  successes?: number;
  trials?: number;
  nullProportion?: number;
  // chi-square goodness of fit
  observedCounts?: number[];
  expectedCounts?: number[];
};

export type HypothesisCurvePoint = { x: number; y: number; rejected: boolean };

export type HypothesisTestResult = {
  statisticLabel: "t" | "z" | "χ²";
  statistic: number;
  df?: number;
  pValue: number;
  rejectNull: boolean;
  alpha: number;
  tail: TailMode;
  criticalLow: number | null;
  criticalHigh: number | null;
  confidenceInterval?: { low: number; high: number; levelPercent: number; estimate: number };
  summary: string;
  curve: { xMin: number; xMax: number; yMax: number; points: HypothesisCurvePoint[] };
};

function normalPdf(z: number): number {
  return Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI);
}

export function normalCdf(z: number): number {
  const abs = Math.abs(z);
  const t = 1 / (1 + 0.2316419 * abs);
  const tail =
    normalPdf(abs) *
    t *
    (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z >= 0 ? 1 - tail : tail;
}

/** Acklam inverse standard normal CDF approximation (accurate to ~1e-9). */
export function inverseNormalCdf(p: number): number {
  if (p <= 0 || p >= 1) throw new Error("Probability must be strictly between 0 and 1.");
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const pLow = 0.02425;
  if (p < pLow) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0]! * q + c[1]!) * q + c[2]!) * q + c[3]!) * q + c[4]!) * q + c[5]!) /
      ((((d[0]! * q + d[1]!) * q + d[2]!) * q + d[3]!) * q + 1);
  }
  if (p <= 1 - pLow) {
    const q = p - 0.5;
    const r = q * q;
    return ((((((a[0]! * r + a[1]!) * r + a[2]!) * r + a[3]!) * r + a[4]!) * r + a[5]!) * q) /
      (((((b[0]! * r + b[1]!) * r + b[2]!) * r + b[3]!) * r + b[4]!) * r + 1);
  }
  const q = Math.sqrt(-2 * Math.log(1 - p));
  return -(((((c[0]! * q + c[1]!) * q + c[2]!) * q + c[3]!) * q + c[4]!) * q + c[5]!) /
    ((((d[0]! * q + d[1]!) * q + d[2]!) * q + d[3]!) * q + 1);
}

function logGamma(z: number): number {
  const cof = [
    76.18009172947146, -86.50532032941677, 24.01409824083091,
    -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5,
  ];
  let x = z;
  let y = z;
  let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (const c of cof) ser += c / ++y;
  return -tmp + Math.log((2.5066282746310005 * ser) / x);
}

function betaCf(a: number, b: number, x: number): number {
  const maxIter = 200;
  const eps = 3e-12;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < 1e-30) d = 1e-30;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= maxIter; m += 1) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = 1 + aa / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = 1 + aa / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < eps) break;
  }
  return h;
}

function regularizedBeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? (bt * betaCf(a, b, x)) / a : 1 - (bt * betaCf(b, a, 1 - x)) / b;
}

export function studentTCdf(t: number, df: number): number {
  const x = df / (df + t * t);
  const ib = regularizedBeta(x, df / 2, 0.5);
  return t >= 0 ? 1 - 0.5 * ib : 0.5 * ib;
}

function studentTPdf(t: number, df: number): number {
  return Math.exp(logGamma((df + 1) / 2) - logGamma(df / 2) - 0.5 * Math.log(df * Math.PI)) *
    Math.pow(1 + (t * t) / df, -(df + 1) / 2);
}

export function inverseStudentT(p: number, df: number): number {
  let lo = -60;
  let hi = 60;
  for (let i = 0; i < 60; i += 1) {
    const mid = (lo + hi) / 2;
    if (studentTCdf(mid, df) < p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Upper-tail regularized incomplete gamma Q(a, x) for chi-square p-values. */
export function chiSquareUpperP(chi2: number, df: number): number {
  if (chi2 <= 0) return 1;
  const a = df / 2;
  const x = chi2 / 2;
  const gln = logGamma(a);
  if (x < a + 1) {
    let ap = a;
    let sum = 1 / a;
    let del = sum;
    for (let n = 1; n <= 200; n += 1) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-12) break;
    }
    return Math.max(0, 1 - sum * Math.exp(-x + a * Math.log(x) - gln));
  }
  let b = x + 1 - a;
  let c = 1e30;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i <= 200; i += 1) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    c = b + an / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-12) break;
  }
  return Math.min(1, Math.max(0, Math.exp(-x + a * Math.log(x) - gln) * h));
}

function chiSquarePdf(x: number, df: number): number {
  if (x <= 0) return 0;
  const k = df / 2;
  return Math.exp((k - 1) * Math.log(x) - x / 2 - k * Math.log(2) - logGamma(k));
}

function inverseChiSquareUpper(alpha: number, df: number): number {
  let lo = 0;
  let hi = Math.max(20, df + 12 * Math.sqrt(2 * df));
  for (let i = 0; i < 60; i += 1) {
    const mid = (lo + hi) / 2;
    if (chiSquareUpperP(mid, df) > alpha) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

function reqFinite(val: number | undefined, label: string): number {
  if (val === undefined || !Number.isFinite(val)) throw new Error(`Enter a finite ${label}.`);
  return val;
}

function pFromSignedCdf(cdf: (x: number) => number, stat: number, tail: TailMode): number {
  const left = cdf(stat);
  const right = 1 - left;
  if (tail === "less") return left;
  if (tail === "greater") return right;
  return Math.min(1, 2 * Math.min(left, right));
}

export function runHypothesisTest(input: HypothesisTestInput): HypothesisTestResult {
  const { kind, tail, alpha } = input;
  if (!(alpha > 0 && alpha < 0.5)) throw new Error("Significance level α must be between 0 and 0.5.");

  if (kind === "chi-square-gof") {
    const obs = input.observedCounts ?? [];
    const exp = input.expectedCounts ?? [];
    if (obs.length < 2 || obs.length !== exp.length) throw new Error("Enter at least 2 matching observed and expected categories.");
    let stat = 0;
    for (let i = 0; i < obs.length; i += 1) {
      if (!Number.isSafeInteger(obs[i]) || obs[i]! < 0) throw new Error("Observed counts must be non-negative whole numbers.");
      if (!Number.isFinite(exp[i]) || exp[i]! <= 0) throw new Error("Expected counts must be positive.");
      const diff = obs[i]! - exp[i]!;
      stat += (diff * diff) / exp[i]!;
    }
    const observedTotal = obs.reduce((sum, item) => sum + item, 0), expectedTotal = exp.reduce((sum, item) => sum + item, 0);
    if (!Number.isFinite(expectedTotal) || !Number.isSafeInteger(observedTotal) || observedTotal <= 0 || Math.abs(observedTotal - expectedTotal) > 1e-8 * Math.max(1, observedTotal)) throw new Error("Observed and expected counts must have the same positive total.");
    const df = obs.length - 1;
    const pValue = chiSquareUpperP(stat, df);
    const critHigh = inverseChiSquareUpper(alpha, df);
    const xMax = Math.max(critHigh * 1.4, stat * 1.25, df + 4 * Math.sqrt(2 * df));
    const points = Array.from({ length: 72 }, (_, i) => {
      const x = Math.max(0.05, (xMax * (i + 1)) / 72);
      return { x, y: chiSquarePdf(x, df), rejected: x >= critHigh };
    });
    const rejectNull = pValue <= alpha;
    return {
      statisticLabel: "χ²",
      statistic: stat,
      df,
      pValue,
      rejectNull,
      alpha,
      tail: "greater",
      criticalLow: null,
      criticalHigh: critHigh,
      summary: `${rejectNull ? "Reject H₀" : "Fail to reject H₀"} at α = ${alpha} (χ² = ${stat.toFixed(3)}, df = ${df}, p = ${pValue < 0.0001 ? pValue.toExponential(2) : pValue.toFixed(4)}).`,
      curve: { xMin: 0, xMax, yMax: Math.max(...points.map(p => p.y), 1e-6), points },
    };
  }

  let stat = 0;
  let df: number | undefined;
  let se = 0;
  let estimate = 0;
  let statLabel: "t" | "z" = "t";

  if (kind === "one-sample-t" || kind === "one-sample-z") {
    const xBar = reqFinite(input.sampleMean, "sample mean");
    const mu0 = reqFinite(input.nullMean, "null mean");
    const sd = reqFinite(input.sampleSd, kind === "one-sample-z" ? "population σ" : "sample SD");
    const n = reqFinite(input.sampleSize, "sample size");
    if (sd <= 0 || !Number.isSafeInteger(n) || n < (kind === "one-sample-z" ? 1 : 2)) throw new Error("Standard deviation must be positive and sample size a whole number ≥ 2 (or ≥ 1 for z).");
    se = sd / Math.sqrt(n);
    estimate = xBar;
    stat = (xBar - mu0) / se;
    if (kind === "one-sample-z") statLabel = "z";
    else df = n - 1;
  } else if (kind === "two-sample-t") {
    const m1 = reqFinite(input.mean1, "group 1 mean");
    const s1 = reqFinite(input.sd1, "group 1 SD");
    const n1 = reqFinite(input.n1, "group 1 size");
    const m2 = reqFinite(input.mean2, "group 2 mean");
    const s2 = reqFinite(input.sd2, "group 2 SD");
    const n2 = reqFinite(input.n2, "group 2 size");
    if (s1 <= 0 || s2 <= 0 || !Number.isSafeInteger(n1) || !Number.isSafeInteger(n2) || n1 < 2 || n2 < 2) throw new Error("Both groups require positive SD and a whole-number size ≥ 2.");
    const v1 = (s1 * s1) / n1;
    const v2 = (s2 * s2) / n2;
    se = Math.sqrt(v1 + v2);
    estimate = m1 - m2;
    stat = estimate / se;
    df = Math.pow(v1 + v2, 2) / ((v1 * v1) / (n1 - 1) + (v2 * v2) / (n2 - 1));
  } else {
    const x = reqFinite(input.successes, "success count");
    const n = reqFinite(input.trials, "trial count");
    const p0 = reqFinite(input.nullProportion, "null proportion p₀");
    if (!Number.isSafeInteger(n) || !Number.isSafeInteger(x) || n < 1 || x < 0 || x > n) throw new Error("Successes and trials must be whole numbers with 0 ≤ x ≤ n and n ≥ 1.");
    if (!(p0 > 0 && p0 < 1)) throw new Error("Null proportion p₀ must be between 0 and 1.");
    const pHat = x / n;
    estimate = pHat;
    se = Math.sqrt((pHat * (1 - pHat)) / n) || Math.sqrt((p0 * (1 - p0)) / n);
    stat = (pHat - p0) / Math.sqrt((p0 * (1 - p0)) / n);
    statLabel = "z";
  }

  const cdf = statLabel === "z" ? normalCdf : (v: number) => studentTCdf(v, df!);
  const pdf = statLabel === "z" ? normalPdf : (v: number) => studentTPdf(v, df!);
  const inv = statLabel === "z" ? inverseNormalCdf : (p: number) => inverseStudentT(p, df!);
  const pValue = pFromSignedCdf(cdf, stat, tail);
  const rejectNull = pValue <= alpha;
  const criticalLow = tail === "two-sided" ? inv(alpha / 2) : tail === "less" ? inv(alpha) : null;
  const criticalHigh = tail === "two-sided" ? inv(1 - alpha / 2) : tail === "greater" ? inv(1 - alpha) : null;
  const ciCrit = inv(1 - alpha / 2);
  const xBound = Math.max(4, Math.abs(stat) + 0.8, Math.abs(criticalHigh ?? 0) + 0.8);
  const points = Array.from({ length: 73 }, (_, i) => {
    const x = -xBound + (2 * xBound * i) / 72;
    const rejected = (criticalLow !== null && x <= criticalLow) || (criticalHigh !== null && x >= criticalHigh);
    return { x, y: pdf(x), rejected };
  });

  return {
    statisticLabel: statLabel,
    statistic: stat,
    df,
    pValue,
    rejectNull,
    alpha,
    tail,
    criticalLow,
    criticalHigh,
    confidenceInterval: {
      low: estimate - ciCrit * se,
      high: estimate + ciCrit * se,
      levelPercent: Math.round((1 - alpha) * 1000) / 10,
      estimate,
    },
    summary: `${rejectNull ? "Reject H₀" : "Fail to reject H₀"} at α = ${alpha} (${statLabel} = ${stat.toFixed(3)}${df ? `, df = ${df.toFixed(1).replace(/\.0$/, "")}` : ""}, p = ${pValue < 0.0001 ? pValue.toExponential(2) : pValue.toFixed(4)}).`,
    curve: { xMin: -xBound, xMax: xBound, yMax: Math.max(...points.map(p => p.y), 1e-6), points },
  };
}

export function runOneWayAnova(groups: number[][], alpha: number) {
  if (!(alpha > 0 && alpha < 0.5)) throw new Error("Choose a significance level between 0 and 0.5.");
  if (groups.length < 2 || groups.length > 20 || groups.some(g => g.length < 2 || g.some(x => !Number.isFinite(x)))) {
    throw new Error("Enter 2–20 groups with at least two finite observations each.");
  }
  const total = groups.reduce((n, g) => n + g.length, 0);
  const mean = groups.flat().reduce((a, b) => a + b, 0) / total;
  const summaries = groups.map(g => {
    const average = g.reduce((a, b) => a + b, 0) / g.length;
    const ss = g.reduce((a, b) => a + (b - average) ** 2, 0);
    const margin = inverseStudentT(1 - alpha / 2, g.length - 1) * Math.sqrt(ss / (g.length - 1) / g.length);
    return { n: g.length, mean: average, ss, low: average - margin, high: average + margin };
  });
  const between = summaries.reduce((s, g) => s + g.n * (g.mean - mean) ** 2, 0);
  const within = summaries.reduce((s, g) => s + g.ss, 0);
  const df1 = groups.length - 1, df2 = total - groups.length;
  if (within === 0) throw new Error("Within-group variance must be positive for an F-test.");
  const statistic = (between / df1) / (within / df2);
  const upper = (f: number) => regularizedBeta(df2 / (df2 + df1 * f), df2 / 2, df1 / 2);
  let lo = 0, hi = 1;
  while (upper(hi) > alpha && hi < 1e12) hi *= 2;
  for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (upper(mid) > alpha) lo = mid; else hi = mid; }
  const critical = (lo + hi) / 2, pValue = upper(statistic);
  return { statistic, pValue, critical, df1, df2, between, within, summaries, reject: pValue < alpha };
}
