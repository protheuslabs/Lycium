export function calculatePricing(price: string, cost: string, customers: string, churn: string, newCustomers = "0") {
  const values = [price, cost, customers, churn, newCustomers].map(value => value.trim() ? Number(value) : NaN);
  const [p, c, n, rate, additions] = values as [number, number, number, number, number];
  if (values.some(value => !Number.isFinite(value) || value < 0) || !Number.isSafeInteger(n) || !Number.isSafeInteger(additions) || rate > 100) return null;
  const mrr = p * n, profit = (p - c) * n;
  const margin = mrr ? profit / mrr * 100 : null;
  const ltv = rate ? (p - c) / (rate / 100) : null;
  const retained = n * (1 - rate / 100);
  const nextCustomers = retained + additions;
  const nextRevenue = nextCustomers * p;
  if ([mrr, profit, margin, ltv, retained, nextCustomers, nextRevenue].some(value => value !== null && !Number.isFinite(value))) return null;
  return { mrr, profit, margin, ltv, retained, newCustomers: additions, nextCustomers, nextRevenue };
}
