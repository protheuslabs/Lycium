export function calculatePricing(price: string, cost: string, customers: string, churn: string) {
  const values = [price, cost, customers, churn].map(value => value.trim() ? Number(value) : NaN);
  const [p, c, n, rate] = values as [number, number, number, number];
  if (values.some(value => !Number.isFinite(value) || value < 0) || !Number.isSafeInteger(n) || rate > 100) return null;
  const mrr = p * n, profit = (p - c) * n;
  const margin = mrr ? profit / mrr * 100 : null;
  const ltv = rate ? (p - c) / (rate / 100) : null;
  const retained = n * (1 - rate / 100);
  const nextRevenue = retained * p;
  if ([mrr, profit, margin, ltv, retained, nextRevenue].some(value => value !== null && !Number.isFinite(value))) return null;
  return { mrr, profit, margin, ltv, retained, nextRevenue };
}

/** Acquisition metrics are optional; no positive gross profit means no payback. */
export function calculateAcquisition(price: string, cost: string, churn: string, acquisition: string) {
  const p = Number(price), c = Number(cost), cac = Number(acquisition), rate = Number(churn);
  if ([price, cost, churn, acquisition].some(v => !v.trim()) || [p, c, cac, rate].some(v => !Number.isFinite(v) || v < 0) || rate > 100) return null;
  const unitProfit = p - c;
  const payback = unitProfit > 0 ? cac / unitProfit : null;
  const ratio = cac > 0 && rate > 0 ? unitProfit / (rate / 100) / cac : null;
  return { payback: payback !== null && Number.isFinite(payback) ? payback : null, ratio: ratio !== null && Number.isFinite(ratio) ? ratio : null };
}

/** Forecast the existing customer cohort, without assuming any new purchases. */
export function projectPricingCohort(price: string, cost: string, customers: string, churn: string) {
  const base = calculatePricing(price, cost, customers, churn);
  if (!base) return null;
  const survival = 1 - Number(churn) / 100;
  let totalRevenue = 0, totalProfit = 0;
  const rows = [];
  for (let month = 1; month <= 12; month++) {
    const share = survival ** (month - 1);
    const revenue = base.mrr * share, profit = base.profit * share;
    totalRevenue += revenue; totalProfit += profit;
    rows.push({ month, customers: Number(customers) * share, revenue, profit });
  }
  return Number.isFinite(totalRevenue) && Number.isFinite(totalProfit) ? { rows, totalRevenue, totalProfit } : null;
}
