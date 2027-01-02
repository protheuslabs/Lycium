export type BillingCadence = "weekly" | "monthly" | "quarterly" | "yearly";

export type SubscriptionItem = {
  id: string;
  name: string;
  cost: number;
  cadence: BillingCadence;
  keep: boolean;
};

export type SubscriptionAuditSummary = {
  totalMonthly: number;
  keptMonthly: number;
  cutMonthlySavings: number;
  totalAnnual: number;
  cutAnnualSavings: number;
  fiveYearInvestedCutSavings: number;
  workHoursPerYearTotal: number | null;
  impulseHoursOfWork: number | null;
};

const ANNUAL_FACTORS: Record<BillingCadence, number> = {
  weekly: 52,
  monthly: 12,
  quarterly: 4,
  yearly: 1,
};

/** Keep valid entries from browser storage without letting malformed entries break rendering. */
export function validateSubscriptionItems(items: readonly unknown[]): SubscriptionItem[] {
  const ids = new Set<string>();
  const result: SubscriptionItem[] = [];
  for (const value of items) {
    if (!value || typeof value !== "object") continue;
    const item = value as Partial<SubscriptionItem>;
    if (typeof item.id !== "string" || !item.id || ids.has(item.id) || typeof item.name !== "string" || !item.name.trim() || typeof item.keep !== "boolean" || typeof item.cadence !== "string" || !Object.hasOwn(ANNUAL_FACTORS, item.cadence) || typeof item.cost !== "number" || !Number.isFinite(item.cost) || item.cost < 0 || !Number.isFinite(annualizedSubscriptionCost(item.cost, item.cadence))) continue;
    ids.add(item.id);
    result.push(item as SubscriptionItem);
  }
  return result;
}

export function annualizedSubscriptionCost(cost: number, cadence: BillingCadence): number {
  if (!Number.isFinite(cost) || cost < 0) return 0;
  return cost * ANNUAL_FACTORS[cadence];
}

export function auditSubscriptions(
  items: readonly SubscriptionItem[],
  options: { hourlyWage?: number | null; annualReturnPercent?: number; impulsePrice?: number | null },
): SubscriptionAuditSummary {
  let totalAnnual = 0;
  let keptAnnual = 0;
  let cutAnnualSavings = 0;
  for (const item of items) {
    const ann = annualizedSubscriptionCost(item.cost, item.cadence);
    totalAnnual += ann;
    if (item.keep) keptAnnual += ann;
    else cutAnnualSavings += ann;
  }
  const totalMonthly = totalAnnual / 12;
  const keptMonthly = keptAnnual / 12;
  const cutMonthlySavings = cutAnnualSavings / 12;

  const r = Math.max(0, Number.isFinite(options.annualReturnPercent) ? options.annualReturnPercent! : 7) / 100 / 12;
  const n = 60; // 5 years monthly compounding
  const fiveYearInvestedCutSavings =
    r > 0
      ? cutMonthlySavings * (Math.expm1(n * Math.log1p(r)) / r)
      : cutMonthlySavings * n;

  const wage = options.hourlyWage;
  const validWage = wage !== undefined && wage !== null && Number.isFinite(wage) && wage > 0 ? wage : null;
  const workHoursPerYearTotal = validWage ? totalAnnual / validWage : null;
  const impulse = options.impulsePrice;
  const impulseHoursOfWork =
    validWage && impulse !== undefined && impulse !== null && Number.isFinite(impulse) && impulse >= 0
      ? impulse / validWage
      : null;

  return {
    totalMonthly,
    keptMonthly,
    cutMonthlySavings,
    totalAnnual,
    cutAnnualSavings,
    fiveYearInvestedCutSavings,
    workHoursPerYearTotal,
    impulseHoursOfWork,
  };
}
