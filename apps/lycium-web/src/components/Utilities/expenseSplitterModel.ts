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

/** Computes exact-to-the-cent balances and minimum-transfer settlements using greedy matching. */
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
    if (!Number.isFinite(exp.amount) || exp.amount <= 0 || !byId.has(exp.payerId)) continue;
    const multiplier = 1 + Math.max(0, Number.isFinite(exp.taxTipPercent) ? exp.taxTipPercent : 0) / 100;
    const cents = Math.round(exp.amount * multiplier * 100);
    if (cents <= 0) continue;
    const members = exp.splitAmongIds.filter(id => byId.has(id));
    const splitTargets = members.length ? members : validParticipants.map(p => p.id);
    if (!splitTargets.length) continue;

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
