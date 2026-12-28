export type SplitParticipant = { id: string; name: string };

export type SplitExpense = {
  id: string;
  title: string;
  payerId: string;
  amount: number;
  taxTipPercent: number;
  splitAmongIds: string[];
};

export type PersonBalance = {
  id: string;
  name: string;
  paidCents: number;
  owedCents: number;
  netCents: number;
};

export type SettlementTransfer = {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  amountCents: number;
};

export type ExpenseSettlementSummary = {
  totalCents: number;
  balances: PersonBalance[];
  transfers: SettlementTransfer[];
};

export function formatCurrencyCents(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  return `${sign}$${(Math.abs(cents) / 100).toFixed(2)}`;
}

// Bound the ledger well inside the safe integer range so cent arithmetic and display agree.
const MAX_LEDGER_CENTS = 1_000_000_000_000;

function decimalRatio(value: number): [bigint, bigint] {
  const [coefficient, exponent = "0"] = value.toString().split("e");
  const [whole, fraction = ""] = coefficient!.split(".");
  const digits = BigInt(whole + fraction);
  const scale = fraction.length - Number(exponent);
  return scale >= 0 ? [digits, 10n ** BigInt(scale)] : [digits * 10n ** BigInt(-scale), 1n];
}

/** Round the decimal amount including tax/tip once, at half-cent boundaries. */
export function expenseTotalCents(amount: number, taxTipPercent: number): number {
  if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(taxTipPercent) || taxTipPercent < 0) {
    throw new Error("Enter a positive finite amount and a nonnegative finite tax/tip percentage.");
  }
  const [amountNumerator, amountDenominator] = decimalRatio(amount);
  const [rateNumerator, rateDenominator] = decimalRatio(taxTipPercent);
  const numerator = amountNumerator * (100n * rateDenominator + rateNumerator);
  const denominator = amountDenominator * rateDenominator;
  const cents = (2n * numerator + denominator) / (2n * denominator);
  if (cents < 1n || cents > BigInt(MAX_LEDGER_CENTS)) {
    throw new Error("Expense total must be between $0.01 and $10 billion.");
  }
  return Number(cents);
}

/** Computes exact-to-the-cent balances and simplified settlements using greedy matching. */
export function calculateExpenseSettlement(
  participants: readonly SplitParticipant[],
  expenses: readonly SplitExpense[],
): ExpenseSettlementSummary {
  const validParticipants = participants.filter(p => p.name.trim());
  const byId = new Map(validParticipants.map(p => [p.id, p.name.trim()]));
  const paidMap = new Map<string, number>();
  const owedMap = new Map<string, number>();
  validParticipants.forEach(p => {
    paidMap.set(p.id, 0);
    owedMap.set(p.id, 0);
  });

  let totalCents = 0;
  for (const exp of expenses) {
    const cents = expenseTotalCents(exp.amount, exp.taxTipPercent);
    if (!byId.has(exp.payerId)) throw new Error("An expense has an unknown payer.");
    const splitTargets = [...new Set(exp.splitAmongIds.filter(id => byId.has(id)))];
    if (!splitTargets.length || splitTargets.length !== exp.splitAmongIds.length) throw new Error("An expense has missing or duplicate split participants.");

    if (totalCents + cents > MAX_LEDGER_CENTS) throw new Error("Group spending cannot exceed $10 billion.");
    totalCents += cents;
    paidMap.set(exp.payerId, (paidMap.get(exp.payerId) ?? 0) + cents);

    const baseShare = Math.floor(cents / splitTargets.length);
    let remainder = cents - baseShare * splitTargets.length;
    for (const memberId of splitTargets) {
      const extra = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder -= 1;
      owedMap.set(memberId, (owedMap.get(memberId) ?? 0) + baseShare + extra);
    }
  }

  const balances: PersonBalance[] = validParticipants.map(p => {
    const paidCents = paidMap.get(p.id) ?? 0;
    const owedCents = owedMap.get(p.id) ?? 0;
    return { id: p.id, name: p.name.trim(), paidCents, owedCents, netCents: paidCents - owedCents };
  });

  const debtors = balances
    .filter(b => b.netCents < 0)
    .map(b => ({ id: b.id, name: b.name, remaining: -b.netCents }))
    .sort((a, b) => b.remaining - a.remaining);
  const creditors = balances
    .filter(b => b.netCents > 0)
    .map(b => ({ id: b.id, name: b.name, remaining: b.netCents }))
    .sort((a, b) => b.remaining - a.remaining);

  const transfers: SettlementTransfer[] = [];
  let di = 0;
  let ci = 0;
  while (di < debtors.length && ci < creditors.length) {
    const debtor = debtors[di]!;
    const creditor = creditors[ci]!;
    const amountCents = Math.min(debtor.remaining, creditor.remaining);
    if (amountCents > 0) {
      transfers.push({
        fromId: debtor.id,
        fromName: debtor.name,
        toId: creditor.id,
        toName: creditor.name,
        amountCents,
      });
    }
    debtor.remaining -= amountCents;
    creditor.remaining -= amountCents;
    if (debtor.remaining === 0) di += 1;
    if (creditor.remaining === 0) ci += 1;
  }

  return { totalCents, balances, transfers };
}
