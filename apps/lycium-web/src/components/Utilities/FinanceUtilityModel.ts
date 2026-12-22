export type CompoundingFrequency = 1 | 2 | 4 | 12 | 365;
export function compoundBalance(principal: number, contributionPerPeriod: number, annualRatePercent: number, years: number, frequency: CompoundingFrequency) {
  if (![principal, contributionPerPeriod, annualRatePercent, years].every(Number.isFinite) || principal < 0 || contributionPerPeriod < 0 || annualRatePercent < 0 || annualRatePercent > 1000 || !Number.isInteger(years) || years < 0 || years > 100) throw new Error("Use nonnegative balances/rates and a whole duration from 0 to 100 years.");
  const periods = years * frequency, rate = annualRatePercent / 100 / frequency;
  const growth = periods * Math.log1p(rate);
  const startingBalance = principal === 0 ? 0 : principal * Math.exp(growth);
  const depositedBalance = contributionPerPeriod === 0 ? 0 : contributionPerPeriod * (rate === 0 ? periods : Math.expm1(growth) / rate);
  const balance = startingBalance + depositedBalance;
  if (!Number.isFinite(balance)) throw new Error("The projected balance exceeds the supported numeric range.");
  return { balance, contributions: principal + contributionPerPeriod * periods, periods };
}

export function calculateLoan(principal: number, annualRatePercent: number, termMonths: number) {
  if (![principal, annualRatePercent, termMonths].every(Number.isFinite) || principal <= 0 || annualRatePercent < 0 || annualRatePercent > 1000 || !Number.isInteger(termMonths) || termMonths < 1 || termMonths > 1200) throw new Error("Enter a positive principal, a nonnegative annual rate, and a whole term from 1 to 1,200 months.");
  const monthlyRate = annualRatePercent / 1200;
  const payment = monthlyRate === 0 ? principal / termMonths : principal * (monthlyRate / -Math.expm1(-termMonths * Math.log1p(monthlyRate)));
  if (!Number.isFinite(payment)) throw new Error("The monthly payment exceeds the supported numeric range.");
  let balance = principal;
  const schedule = Array.from({ length: termMonths }, (_, index) => {
    const interest = balance * monthlyRate;
    const principalPaid = index === termMonths - 1 ? balance : payment - interest;
    balance = Math.max(0, balance - principalPaid);
    return { payment: index === termMonths - 1 ? principalPaid + interest : payment, principal: principalPaid, interest, balance };
  });
  const totalPaid = schedule.reduce((sum, row) => sum + row.payment, 0);
  const totalInterest = schedule.reduce((sum, row) => sum + row.interest, 0);
  if (!Number.isFinite(totalPaid) || !Number.isFinite(totalInterest)) throw new Error("The loan total exceeds the supported numeric range.");
  return { monthlyPayment: payment, totalPaid, totalInterest, schedule };
}

export function calculateBreakEven(fixedCosts: number, variableCostPerUnit: number, pricePerUnit: number) {
  if (![fixedCosts, variableCostPerUnit, pricePerUnit].every(Number.isFinite) || fixedCosts < 0 || variableCostPerUnit < 0 || pricePerUnit <= variableCostPerUnit) throw new Error("Fixed and variable costs must be nonnegative, and selling price must exceed variable cost.");
  // For ordinary currency inputs, subtract integer cents before rounding sales up.
  // This avoids reporting four sales for a $0.30 cost at $0.10 contribution.
  const toSafeCents = (amount: number) => {
    const cents = Math.round(amount * 100);
    return Number.isSafeInteger(cents) && cents / 100 === amount ? cents : null;
  };
  const fixedCents = toSafeCents(fixedCosts), variableCents = toSafeCents(variableCostPerUnit), priceCents = toSafeCents(pricePerUnit);
  const contributionCents = priceCents !== null && variableCents !== null ? priceCents - variableCents : null;
  const contributionPerUnit = contributionCents === null ? pricePerUnit - variableCostPerUnit : contributionCents / 100;
  const units = fixedCents !== null && contributionCents !== null ? fixedCents / contributionCents : fixedCosts / contributionPerUnit;
  const wholeUnits = Math.ceil(units);
  const wholeUnitRevenue = wholeUnits * pricePerUnit;
  if (!Number.isSafeInteger(wholeUnits) || !Number.isFinite(wholeUnitRevenue)) throw new Error("The break-even result is outside the supported range.");
  return { units, wholeUnits, wholeUnitRevenue, contributionPerUnit };
}

export function calculateMarginAndMarkup(revenue: number, cost: number) {
  if (![revenue, cost].every(Number.isFinite) || revenue < 0 || cost < 0) throw new Error("Revenue and cost must be nonnegative finite amounts.");
  const profit = revenue - cost;
  const marginPercent = revenue === 0 ? null : profit / revenue * 100;
  const markupPercent = cost === 0 ? null : profit / cost * 100;
  if ([marginPercent, markupPercent].some(value => value !== null && !Number.isFinite(value))) throw new Error("Margin or markup is outside the supported numeric range.");
  return { profit, marginPercent, markupPercent };
}

export function requiredSellingPrice(cost: number, targetMarginPercent: number) {
  if (![cost, targetMarginPercent].every(Number.isFinite) || cost < 0 || targetMarginPercent < 0 || targetMarginPercent >= 100) throw new Error("Cost must be nonnegative and target margin must be from 0% up to (but not including) 100%.");
  const price = cost / (1 - targetMarginPercent / 100);
  if (!Number.isFinite(price)) throw new Error("Required selling price is outside the supported numeric range.");
  return { price, profit: price - cost };
}

export function parseNpvCashFlows(input: string) {
  if (!input.trim()) throw new Error("Enter 1 to 1,000 finite cash flows, starting with the amount at time 0.");
  const groups = input.trim().replaceAll("−", "-").split(/[,;]/);
  if (groups.some(group => !group.trim())) throw new Error("Enter a cash flow for every period. Use 0 for a period with no cash flow.");
  const tokens = groups.flatMap(group => group.trim().split(/\s+/));
  if (tokens.some(token => !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(token))) throw new Error("Use decimal amounts separated by spaces, commas, or semicolons.");
  const cashFlows = tokens.map(Number);
  if (!cashFlows.length || cashFlows.length > 1000 || cashFlows.some(value => !Number.isFinite(value))) throw new Error("Enter 1 to 1,000 finite cash flows, starting with the amount at time 0.");
  return cashFlows;
}

export function calculateNpv(cashFlowsInput: string, discountRatePercent: number) {
  const cashFlows = parseNpvCashFlows(cashFlowsInput);
  if (!Number.isFinite(discountRatePercent) || discountRatePercent <= -100 || discountRatePercent > 10000) throw new Error("Discount rate must be greater than −100% and at most 10,000% per period.");
  const rate = discountRatePercent / 100;
  const value = cashFlows.reduce((sum, cashFlow, period) => sum + cashFlow / (1 + rate) ** period, 0);
  if (!Number.isFinite(value)) throw new Error("The NPV is outside the supported numeric range.");
  return value;
}
