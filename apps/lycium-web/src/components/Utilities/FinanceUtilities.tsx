"use client";

import { useState, type ReactNode } from "react";
import { calculateBreakEven, calculateLoan, calculateMarginAndMarkup, calculateNpv, compoundBalance } from "./FinanceUtilityModel";
import type { CompoundingFrequency } from "./FinanceUtilityModel";

function Field({ label, value, onChange, type = "number" }: { label: string; value: string; onChange: (value: string) => void; type?: "number" | "text" }) { return <label className="utility-chem-field"><span>{label}</span><input type={type} inputMode={type === "number" ? "decimal" : undefined} value={value} onChange={event => onChange(event.target.value)}/></label>; }
function Result({ children }: { children: ReactNode }) { return <div className="utility-chem-result"><output aria-live="polite">{children}</output></div>; }
function ErrorMessage({ children }: { children: ReactNode }) { return children ? <p role="alert">{children}</p> : null; }
function money(value: number, currency = "USD") { return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(value); }

export function CompoundInterestUtility() {
  const [principal, setPrincipal] = useState("1000"), [contribution, setContribution] = useState("100"), [rate, setRate] = useState("5"), [years, setYears] = useState("10"), [frequency, setFrequency] = useState<CompoundingFrequency>(12); let result = "—", detail = "", error = "";
  try { const value = compoundBalance(Number(principal), Number(contribution), Number(rate), Number(years), frequency); result = money(value.balance); detail = `${money(value.contributions)} total contributions · ${value.periods} periods`; } catch (cause) { error = cause instanceof Error ? cause.message : "Check the investment values."; }
  return <div className="utility-chemistry"><div className="utility-chem-grid"><Field label="Initial balance ($)" value={principal} onChange={setPrincipal}/><Field label="Contribution each period ($)" value={contribution} onChange={setContribution}/><Field label="Annual interest rate (%)" value={rate} onChange={setRate}/><Field label="Years" value={years} onChange={setYears}/></div><label className="utility-chem-field"><span>Compounding and contribution frequency</span><select value={frequency} onChange={event=>setFrequency(Number(event.target.value) as CompoundingFrequency)}><option value={1}>Annually</option><option value={2}>Semiannually</option><option value={4}>Quarterly</option><option value={12}>Monthly</option><option value={365}>Daily</option></select></label><Result>{result}</Result><p className="utility-finance-detail">{detail}</p><ErrorMessage>{error}</ErrorMessage><small>Contributions are deposited at the end of each compounding period; taxes, fees, and changing rates are excluded.</small></div>;
}

export function LoanCalculatorUtility() {
  const [principal, setPrincipal] = useState("20000"), [rate, setRate] = useState("6"), [months, setMonths] = useState("60"); let loan: ReturnType<typeof calculateLoan> | null = null, error = "";
  try { loan = calculateLoan(Number(principal), Number(rate), Number(months)); } catch (cause) { error = cause instanceof Error ? cause.message : "Check loan terms."; }
  return <div className="utility-chemistry"><div className="utility-chem-grid"><Field label="Loan principal ($)" value={principal} onChange={setPrincipal}/><Field label="Annual interest rate (%)" value={rate} onChange={setRate}/><Field label="Term (months)" value={months} onChange={setMonths}/></div><Result>{loan ? `${money(loan.monthlyPayment)} / month` : "—"}</Result>{loan&&<p className="utility-finance-detail">Total paid {money(loan.totalPaid)} · Total interest {money(loan.totalInterest)}</p>}<ErrorMessage>{error}</ErrorMessage>{loan&&<details className="utility-loan-schedule"><summary>Amortization schedule ({loan.schedule.length} payments)</summary><div role="region" aria-label="Loan amortization schedule" tabIndex={0}><table><thead><tr><th>Month</th><th>Payment</th><th>Principal</th><th>Interest</th><th>Balance</th></tr></thead><tbody>{loan.schedule.map((row,index)=><tr key={index}><td>{index+1}</td><td>{money(row.payment)}</td><td>{money(row.principal)}</td><td>{money(row.interest)}</td><td>{money(row.balance)}</td></tr>)}</tbody></table></div></details>}<small>Fixed-rate loan with monthly payments; excludes taxes, insurance, and lender fees.</small></div>;
}

export function BreakEvenUtility() {
  const [fixed, setFixed] = useState("10000"), [variable, setVariable] = useState("12"), [price, setPrice] = useState("20"); let result = "—", detail = "", error = "";
  try { const value=calculateBreakEven(Number(fixed),Number(variable),Number(price));result=`${value.wholeUnits.toLocaleString()} units`;detail=`Exact break-even ${value.units.toFixed(2)} units · Revenue ${money(value.revenue)}`; } catch(cause) {error=cause instanceof Error?cause.message:"Check costs and price.";}
  return <div className="utility-chemistry"><div className="utility-chem-grid"><Field label="Fixed costs ($)" value={fixed} onChange={setFixed}/><Field label="Variable cost per unit ($)" value={variable} onChange={setVariable}/><Field label="Selling price per unit ($)" value={price} onChange={setPrice}/></div><Result>{result}</Result><p className="utility-finance-detail">{detail}</p><ErrorMessage>{error}</ErrorMessage><small>Break-even units are rounded up to the next whole sale; assumes constant unit price and variable cost.</small></div>;
}

export function MarginMarkupUtility() {
  const [revenue, setRevenue] = useState("125"), [cost, setCost] = useState("100"); let result="—",error="";
  try {const value=calculateMarginAndMarkup(Number(revenue),Number(cost));result=`Profit ${money(value.profit)} · Margin ${value.marginPercent===null?"undefined":`${value.marginPercent.toFixed(2)}%`} · Markup ${value.markupPercent===null?"undefined":`${value.markupPercent.toFixed(2)}%`}`;}catch(cause){error=cause instanceof Error?cause.message:"Check revenue and cost.";}
  return <div className="utility-chemistry"><div className="utility-chem-grid"><Field label="Revenue or selling price ($)" value={revenue} onChange={setRevenue}/><Field label="Cost ($)" value={cost} onChange={setCost}/></div><Result>{result}</Result><ErrorMessage>{error}</ErrorMessage><small>Margin = profit ÷ revenue. Markup = profit ÷ cost. Negative values indicate a loss.</small></div>;
}

export function NpvUtility() {
  const [cashFlows, setCashFlows] = useState("-1000, 300, 400, 500"), [rate, setRate] = useState("8"); let result="—",error="";
  try {result=money(calculateNpv(cashFlows,Number(rate)));}catch(cause){error=cause instanceof Error?cause.message:"Check rate and cash flows.";}
  return <div className="utility-chemistry"><Field label="Cash flows by period ($), starting at time 0" value={cashFlows} onChange={setCashFlows} type="text"/><Field label="Discount rate per period (%)" value={rate} onChange={setRate}/><Result>{`${result} NPV`}</Result><ErrorMessage>{error}</ErrorMessage><small>Enter an initial cash flow followed by one value per equal-length period; the first value is not discounted.</small></div>;
}
