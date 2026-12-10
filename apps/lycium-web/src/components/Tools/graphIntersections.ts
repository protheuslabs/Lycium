/** Numerically find sign-changing intersections. Tangencies are not guaranteed. */
export type IntervalValue = { lo: number; hi: number };
export type Curve = { id: string; evaluate: (x: number) => number; interval: (lo: number, hi: number) => IntervalValue };
export type Intersection = { first: string; second: string; x: number; y: number };
export type Intercept = { curve: string; axis: "x" | "y"; x: number; y: number };
export type Extremum = { curve: string; kind: "minimum" | "maximum"; x: number; y: number };
export type GraphAnalysisKeyPoint = {
  id: string;
  kind: "intersection" | "root" | "y-intercept" | "minimum" | "maximum";
  label: string;
  x: number;
  y: number;
};

export function findExtrema(curves: readonly Curve[], xDomain: readonly [number, number], yDomain: readonly [number, number], samples = 256): Extremum[] {
  const [min, max] = xDomain;
  if (!Number.isFinite(min) || !Number.isFinite(max) || !(min < max) || !Number.isFinite(max - min)) return [];
  const dx = (max - min) / samples;
  const h = Math.max(dx * 0.02, 1e-6);
  const results: Extremum[] = [];
  for (const curve of curves) {
    const derivative = (x: number) => {
      try {
        const y1 = curve.evaluate(x - h), y2 = curve.evaluate(x + h);
        return Number.isFinite(y1) && Number.isFinite(y2) ? (y2 - y1) / (2 * h) : NaN;
      } catch { return NaN; }
    };
    for (let k = 0; k < samples; k += 1) {
      let left = min + k * dx, right = k === samples - 1 ? max : min + (k + 1) * dx;
      let dl = derivative(left), dr = derivative(right);
      if (!Number.isFinite(dl) || !Number.isFinite(dr) || dl === 0 && dr === 0 || (dl !== 0 && dr !== 0 && Math.sign(dl) === Math.sign(dr))) continue;
      try {
        const iv = curve.interval(left, right);
        if (!iv || !Number.isFinite(iv.lo) || !Number.isFinite(iv.hi) || iv.lo > iv.hi) continue;
      } catch { continue; }
      const initialSign = Math.sign(dl);
      for (let iter = 0; iter < 35 && dl !== 0 && dr !== 0; iter += 1) {
        const mid = (left + right) / 2;
        if (mid === left || mid === right) break;
        const dm = derivative(mid);
        if (!Number.isFinite(dm)) { left = NaN; break; }
        if (dm === 0) { left = right = mid; break; }
        if (Math.sign(dl) !== Math.sign(dm)) { right = mid; dr = dm; } else { left = mid; dl = dm; }
      }
      const x = dl === 0 ? left : dr === 0 ? right : (left + right) / 2;
      if (!Number.isFinite(x)) continue;
      try {
        const y = curve.evaluate(x);
        const yBefore = curve.evaluate(x - h * 2), yAfter = curve.evaluate(x + h * 2);
        if (!Number.isFinite(y) || !Number.isFinite(yBefore) || !Number.isFinite(yAfter)) continue;
        if (y < yDomain[0] || y > yDomain[1]) continue;
        const kind = initialSign < 0 || (y <= yBefore && y <= yAfter) ? "minimum" : "maximum";
        if (results.some(pt => pt.curve === curve.id && Math.abs(pt.x - x) < dx * 0.5)) continue;
        results.push({ curve: curve.id, kind, x, y });
      } catch { continue; }
      if (results.length >= 40) return results;
    }
  }
  return results;
}

export function collectGraphKeyPoints(curves: readonly Curve[], xDomain: readonly [number, number], yDomain: readonly [number, number]): GraphAnalysisKeyPoint[] {
  const limited = curves.slice(0, 6);
  const points: GraphAnalysisKeyPoint[] = [];
  const pushUnique = (item: GraphAnalysisKeyPoint) => {
    const tol = Math.max(1e-6, (xDomain[1] - xDomain[0]) * 1e-4);
    const existing = points.find(point => Math.abs(point.x - item.x) < tol && Math.abs(point.y - item.y) < tol);
    if (!existing) points.push(item);
    else if (!existing.label.includes(item.label)) existing.label = `${existing.label} · ${item.label}`;
  };
  for (const pt of findCrossings(limited, xDomain)) {
    if (pt.y >= yDomain[0] && pt.y <= yDomain[1]) {
      pushUnique({ id: `int-${pt.first}-${pt.second}-${pt.x.toFixed(4)}`, kind: "intersection", label: "Intersection", x: pt.x, y: pt.y });
    }
  }
  for (const pt of findExtrema(limited, xDomain, yDomain)) {
    pushUnique({
      id: `ext-${pt.curve}-${pt.kind}-${pt.x.toFixed(4)}`,
      kind: pt.kind,
      label: pt.kind === "minimum" ? "Minimum" : "Maximum",
      x: pt.x,
      y: pt.y,
    });
  }
  for (const pt of findIntercepts(limited, xDomain, yDomain)) {
    pushUnique({
      id: `icp-${pt.curve}-${pt.axis}-${pt.x.toFixed(4)}`,
      kind: pt.axis === "x" ? "root" : "y-intercept",
      label: pt.axis === "x" ? "Root" : "y-intercept",
      x: pt.x,
      y: pt.y,
    });
  }
  return points.slice(0, 48);
}

/** Find sign-changing x-intercepts and the y-intercept in a visible viewport. */
export function findIntercepts(curves: readonly Curve[], xDomain: readonly [number, number], yDomain: readonly [number, number]): Intercept[] {
  const zero: Curve = { id: "__axis__", evaluate: () => 0, interval: () => ({ lo: 0, hi: 0 }) };
  const result: Intercept[] = [];
  for (const curve of curves) {
    if (yDomain[0] <= 0 && yDomain[1] >= 0) {
      for (const crossing of findCrossings([curve, zero], xDomain)) result.push({ curve: curve.id, axis: "x", x: crossing.x, y: 0 });
    }
    if (xDomain[0] <= 0 && xDomain[1] >= 0) {
      try {
        const y = curve.evaluate(0);
        if (Number.isFinite(y) && y >= yDomain[0] && y <= yDomain[1]) result.push({ curve: curve.id, axis: "y", x: 0, y });
      } catch { /* undefined at x=0 */ }
    }
  }
  return result.slice(0, 100);
}

export function findCrossings(curves: readonly Curve[], domain: readonly [number, number], samples = 256): Intersection[] {
  const [min, max] = domain;
  if (!Number.isFinite(min) || !Number.isFinite(max) || !(min < max) || !Number.isFinite(max - min)) return [];
  const results: Intersection[] = [];
  const dx = (max - min) / samples;
  for (let i = 0; i < curves.length; i++) for (let j = i + 1; j < curves.length; j++) {
    const a = curves[i], b = curves[j];
    const evaluate = (x: number) => { try { const y1 = a.evaluate(x), y2 = b.evaluate(x); return Number.isFinite(y1) && Number.isFinite(y2) ? y1 - y2 : NaN; } catch { return NaN; } };
    for (let k = 0; k < samples; k++) {
      let left = min + k * dx, right = k === samples - 1 ? max : min + (k + 1) * dx;
      let fl = evaluate(left), fr = evaluate(right);
      if (!Number.isFinite(fl) || !Number.isFinite(fr) || (fl === 0 && fr === 0) || (fl !== 0 && fr !== 0 && Math.sign(fl) === Math.sign(fr))) continue;
      try {
        // Reject candidate intervals where either function is unbounded or undefined.
        const intervals = [a.interval(left, right), b.interval(left, right)];
        if (intervals.some((v) => !v || !Number.isFinite(v.lo) || !Number.isFinite(v.hi) || v.lo > v.hi)) continue;
      } catch { continue; }
      for (let iteration = 0; iteration < 45 && fl !== 0 && fr !== 0; iteration++) {
        const mid = (left + right) / 2;
        if (mid === left || mid === right) break;
        const fm = evaluate(mid);
        if (!Number.isFinite(fm)) { left = NaN; break; }
        if (fm === 0) { left = right = mid; break; }
        if (Math.sign(fl) !== Math.sign(fm)) { right = mid; fr = fm; } else { left = mid; fl = fm; }
      }
      const x = fl === 0 ? left : fr === 0 ? right : (left + right) / 2;
      if (!Number.isFinite(x)) continue;
      try {
        const y1 = a.evaluate(x), y2 = b.evaluate(x);
        const tolerance = 1e-7 * Math.max(1, Math.abs(y1), Math.abs(y2));
        if (!Number.isFinite(y1) || !Number.isFinite(y2) || Math.abs(y1 - y2) > tolerance) continue;
        if (results.some((point) => point.first === a.id && point.second === b.id && Math.abs(point.x - x) < dx / 4)) continue;
        results.push({ first: a.id, second: b.id, x, y: (y1 + y2) / 2 });
      } catch { continue; }
      if (results.length >= 100) return results;
    }
  }
  return results;
}
