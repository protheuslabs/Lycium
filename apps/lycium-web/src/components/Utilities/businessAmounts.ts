/** Parse non-negative USD amounts without introducing sub-cent rounding. */
export function usdCents(value: string): number | null {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value.trim())) return null;
  const [whole, fraction = ""] = value.trim().split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}
export function proposalTotal(items: readonly { amount: string; quantity: string }[]): number | null {
  let cents = 0;
  for (const item of items) {
    const amount = usdCents(item.amount), qty = Number(item.quantity);
    if (amount === null || !item.quantity.trim() || !Number.isSafeInteger(qty) || qty < 1) return null;
    cents += amount * qty;
    if (!Number.isSafeInteger(cents)) return null;
  }
  return cents / 100;
}
export function budgetTotals(income: string, goal: string, amounts: readonly number[]) {
  const i = usdCents(income), g = usdCents(goal);
  if (i === null || g === null || amounts.some(amount => !Number.isFinite(amount) || amount < 0)) return null;
  const cents = amounts.map(amount => usdCents(String(amount)));
  if (cents.some(amount => amount === null)) return null;
  const spent = cents.reduce<number>((sum, amount) => sum + (amount ?? 0), 0);
  if (!Number.isSafeInteger(spent) || !Number.isSafeInteger(i - g - spent)) return null;
  return { spent: spent / 100, available: Math.max(0, i - g) / 100, remaining: (i - g - spent) / 100 };
}
