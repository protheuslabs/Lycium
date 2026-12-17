export interface ModelLoan { id: string; name: string; principal: number; annualRate: number; months: number; startMonth: number }
export function amortizeLoan(loan: ModelLoan) {
  if (!Number.isFinite(loan.principal) || loan.principal <= 0 || !Number.isFinite(loan.annualRate) ||
    loan.annualRate < 0 || loan.annualRate > 100 || !Number.isInteger(loan.months) || loan.months < 1 || loan.months > 360)
    return [];
  const rate = loan.annualRate / 1200;
  const payment = rate ? loan.principal * rate / -Math.expm1(-loan.months * Math.log1p(rate)) : loan.principal / loan.months;
  let balance = loan.principal;
  return Array.from({ length: loan.months }, (_, index) => {
    const interest = balance * rate;
    const principal = index === loan.months - 1 ? balance : Math.min(balance, payment - interest);
    balance = Math.max(0, balance - principal);
    return { month: loan.startMonth + index + 1, payment: principal + interest, principal, interest, balance };
  });
}
