"use client";

import { useState, type ReactNode } from "react";
import { calculateBreakEven, calculateIrr, calculateLoan, calculateMarginAndMarkup, calculateNpv, compoundBalance, parseNpvCashFlows, requiredSellingPrice, unitsForTargetProfit } from "./FinanceUtilityModel";
import type { CompoundingFrequency } from "./FinanceUtilityModel";
import { UtilityLineChart } from "./UtilityLineChart";
import "./utilityVisuals.css";

function Field({ label, value, onChange, type = "number" }: { label: string; value: string; onChange: (value: string) => void; type?: "number" | "text" }) { return <label className="utility-chem-field"><span>{label}</span><input type={type} inputMode={type === "number" ? "decimal" : undefined} value={value} onChange={event => onChange(event.target.value)}/></label>; }
function Result({ children }: { children: ReactNode }) { return <div className="utility-chem-result"><output aria-live="polite">{children}</output></div>; }
function ErrorMessage({ children }: { children: ReactNode }) { return children ? <p role="alert">{children}</p> : null; }
function money(value: number, currency = "USD") { return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(value); }

export function CompoundInterestUtility() {
  const [principal, setPrincipal] = useState("1000"), [contribution, setContribution] = useState("100"), [rate, setRate] = useState("5"), [years, setYears] = useState("10"), [frequency, setFrequency] = useState<CompoundingFrequency>(12); let result = "—", detail = "", error = "";
  const incomplete = [principal, contribution, rate, years].some(value => !value.trim());
  if (!incomplete) try { const value = compoundBalance(Number(principal), Number(contribution), Number(rate), Number(years), frequency); result = money(value.balance); detail = `${money(value.contributions)} total contributions · ${value.periods} periods`; } catch (cause) { error = cause instanceof Error ? cause.message : "Check the investment values."; }
  const projectionYears = Array.from({ length: incomplete || error ? 0 : Math.min(Number(years), 20) + 1 }, (_, index) => Number(years) > 20 ? Math.round(index * Number(years) / 20) : index);
  const projection = (() => { try { return projectionYears.map(year => compoundBalance(Number(principal), Number(contribution), Number(rate), year, frequency).balance); } catch { return []; } })();
  const invested = projectionYears.map(year => Number(principal) + Number(contribution) * frequency * year);
  const yearlyRows = !incomplete && !error ? Array.from({ length: Math.min(Number(years), 40) + 1 }, (_, year) => { const point = compoundBalance(Number(principal), Number(contribution), Number(rate), year, frequency); return { year, balance: point.balance, contributions: point.contributions }; }) : [];
  return <div className="utility-chemistry"><div className="utility-chem-grid"><Field label="Initial balance ($)" value={principal} onChange={setPrincipal}/><Field label="Contribution each period ($)" value={contribution} onChange={setContribution}/><Field label="Annual interest rate (%)" value={rate} onChange={setRate}/><Field label="Years" value={years} onChange={setYears}/></div><label className="utility-chem-field"><span>Compounding and contribution frequency</span><select value={frequency} onChange={event=>setFrequency(Number(event.target.value) as CompoundingFrequency)}><option value={1}>Annually</option><option value={2}>Semiannually</option><option value={4}>Quarterly</option><option value={12}>Monthly</option><option value={365}>Daily</option></select></label><Result>{result}</Result><p className="utility-finance-detail">{detail}</p><ErrorMessage>{incomplete ? "Enter a balance, contribution, interest rate, and duration to see a projection." : error}</ErrorMessage>{!incomplete&&!error&&<UtilityLineChart title="Projected balance over time" xLabel="Years" yLabel="Balance ($)" series={[{label:"Total balance",values:projection,color:"#5b8def"},{label:"Principal + contributions",values:invested,color:"#64b69c"}]}/>}{yearlyRows.length>0&&<><details className="utility-loan-schedule"><summary>Year-by-year projection ({yearlyRows.length} rows)</summary><div role="region" aria-label="Compound interest yearly projection" tabIndex={0}><table><thead><tr><th>Year</th><th>Balance</th><th>Contributed</th></tr></thead><tbody>{yearlyRows.map(row=><tr key={row.year}><td>{row.year}</td><td>{money(row.balance)}</td><td>{money(row.contributions)}</td></tr>)}</tbody></table></div></details><button type="button" className="utility-chem-action" onClick={() => { const csv = ["Year,Balance,Contributed", ...yearlyRows.map(row => `${row.year},${row.balance.toFixed(2)},${row.contributions.toFixed(2)}`)].join("\n"); const blob = new Blob([csv], { type: "text/csv" }); const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = "compound-interest-projection.csv"; link.click(); URL.revokeObjectURL(url); }}>Download projection (CSV)</button></>}<small>Contributions are deposited at the end of each compounding period; taxes, fees, and changing rates are excluded.</small></div>;
}

export function LoanCalculatorUtility() {
  const [principal, setPrincipal] = useState("20000"), [rate, setRate] = useState("6"), [months, setMonths] = useState("60"), [extra, setExtra] = useState("0"); let loan: ReturnType<typeof calculateLoan> | null = null, error = "";
  const years = Number(months) / 12;
  const incomplete = [principal, rate, months].some(value => !value.trim());
  if (!incomplete) try { loan = calculateLoan(Number(principal), Number(rate), Number(months), extra.trim() ? Number(extra) : 0); } catch (cause) { error = cause instanceof Error ? cause.message : "Check loan terms."; }
  const yearly = loan ? Array.from({ length: Math.ceil(loan.schedule.length / 12) }, (_, year) => { const slice = loan!.schedule.slice(year * 12, year * 12 + 12); return { year: year + 1, payment: slice.reduce((sum, row) => sum + row.payment, 0), principal: slice.reduce((sum, row) => sum + row.principal, 0), interest: slice.reduce((sum, row) => sum + row.interest, 0), balance: slice.at(-1)?.balance ?? 0 }; }) : [];
  return <div className="utility-chemistry"><div className="utility-chem-grid"><Field label="Loan principal ($)" value={principal} onChange={setPrincipal}/><Field label="Annual interest rate (%)" value={rate} onChange={setRate}/><Field label="Term (months)" value={months} onChange={setMonths}/><Field label="Term (years)" value={Number.isFinite(years) ? String(Number(years.toFixed(4))) : ""} onChange={value => { const next = Number(value); if (Number.isFinite(next) && next > 0) setMonths(String(Math.round(next * 12))); else setMonths(""); }}/><Field label="Extra monthly payment ($)" value={extra} onChange={setExtra}/></div><Result>{loan ? `${money(loan.schedule[0]?.payment ?? loan.monthlyPayment)} / month` : "—"}</Result>{loan&&<p className="utility-finance-detail">Scheduled payment {money(loan.monthlyPayment)} · Total paid {money(loan.totalPaid)} · Total interest {money(loan.totalInterest)} · Payoff in {loan.payoffMonths} months</p>}<ErrorMessage>{incomplete ? "Enter a principal, annual interest rate, and term to calculate the loan." : error}</ErrorMessage>{loan&&<UtilityLineChart title="Remaining balance" xLabel="Month" yLabel="Balance ($)" series={[{label:"Balance",values:loan.schedule.map(row=>row.balance),color:"#5b8def"},{label:"Interest paid",values:loan.schedule.map((_,index)=>loan!.schedule.slice(0,index+1).reduce((sum,row)=>sum+row.interest,0)),color:"#e58d65"}]}/>}{yearly.length>0&&<div className="utility-chem-table-wrap" aria-label="Yearly loan summary"><table><thead><tr><th>Year</th><th>Paid</th><th>Principal</th><th>Interest</th><th>Balance</th></tr></thead><tbody>{yearly.map(row=><tr key={row.year}><td>{row.year}</td><td>{money(row.payment)}</td><td>{money(row.principal)}</td><td>{money(row.interest)}</td><td>{money(row.balance)}</td></tr>)}</tbody></table></div>}{loan&&<details className="utility-loan-schedule"><summary>Amortization schedule ({loan.schedule.length} payments)</summary><div role="region" aria-label="Loan amortization schedule" tabIndex={0}><table><thead><tr><th>Month</th><th>Payment</th><th>Principal</th><th>Interest</th><th>Balance</th></tr></thead><tbody>{loan.schedule.map((row,index)=><tr key={index}><td>{index+1}</td><td>{money(row.payment)}</td><td>{money(row.principal)}</td><td>{money(row.interest)}</td><td>{money(row.balance)}</td></tr>)}</tbody></table></div></details>}{loan&&<button type="button" className="utility-chem-action" onClick={() => { const header = "Month,Payment,Principal,Interest,Balance"; const rows = loan.schedule.map((row, index) => `${index + 1},${row.payment.toFixed(2)},${row.principal.toFixed(2)},${row.interest.toFixed(2)},${row.balance.toFixed(2)}`); const blob = new Blob([[header, ...rows].join(String.fromCharCode(13, 10))], { type: "text/csv" }); const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = "loan-amortization-schedule.csv"; link.click(); URL.revokeObjectURL(url); }}>Download schedule (CSV)</button>}<small>Fixed-rate loan with monthly payments; excludes taxes, insurance, and lender fees. Extra payments shorten the schedule and reduce interest.</small></div>;
}

export function BreakEvenUtility() {
  const [fixed, setFixed] = useState("10000"), [variable, setVariable] = useState("12"), [price, setPrice] = useState("20"), [targetProfit, setTargetProfit] = useState("");
  const fixedAmount = Number(fixed), variableAmount = Number(variable), salePrice = Number(price);
  const incomplete = [fixed, variable, price].some(value => !value.trim());
  let calculation: ReturnType<typeof calculateBreakEven> | null = null, error = "";
  if (!incomplete) {
    try { calculation = calculateBreakEven(fixedAmount, variableAmount, salePrice); }
    catch (cause) { error = cause instanceof Error ? cause.message : "Check costs and price."; }
  }
  const end = calculation ? Math.max(10, Math.ceil(calculation.units * 1.5)) : 0;
  const chartUnits = Array.from({ length: 11 }, (_, index) => end * (index / 10));
  const series = [
    { label: "Revenue", values: chartUnits.map(units => units * salePrice), color: "#5b8def" },
    { label: "Total costs", values: chartUnits.map(units => fixedAmount + units * variableAmount), color: "#e58d65" },
  ];
  const canPlot = end > 0 && series.every(item => item.values.every(Number.isFinite));
  return <div className="utility-chemistry">
    <div className="utility-chem-grid">
      <Field label="Fixed costs ($)" value={fixed} onChange={setFixed}/>
      <Field label="Variable cost per unit ($)" value={variable} onChange={setVariable}/>
      <Field label="Selling price per unit ($)" value={price} onChange={setPrice}/>
      <Field label="Target profit ($, optional)" value={targetProfit} onChange={setTargetProfit}/>
    </div>
    <Result>{calculation ? `${calculation.wholeUnits.toLocaleString()} units` : incomplete ? "Enter all three amounts to calculate break-even." : "—"}</Result>
    <ErrorMessage>{error}</ErrorMessage>
    {calculation && <>
      <p className="utility-finance-detail">Revenue at whole-unit target: {money(calculation.wholeUnitRevenue)} · Contribution per unit: {money(calculation.contributionPerUnit)}</p>
      {targetProfit.trim() && (() => { try { const target = unitsForTargetProfit(fixedAmount, variableAmount, salePrice, Number(targetProfit)); return <p className="utility-finance-detail">To earn {money(Number(targetProfit))} profit, sell {target.wholeUnits.toLocaleString()} units ({money(target.revenue)} revenue).</p>; } catch (cause) { return <ErrorMessage>{cause instanceof Error ? cause.message : "Check the target profit."}</ErrorMessage>; } })()}
      {canPlot && <UtilityLineChart title="Revenue and total costs" xLabel="Units sold" yLabel="Dollars" series={series} marker={{ fraction: calculation.units / end, label: `Break-even ${calculation.units.toFixed(1)} units` }}/>}
    </>}
    <small>The chart marks where revenue equals costs. The sales target rounds up to a whole unit and assumes constant unit price and variable cost.</small>
  </div>;
}

export function MarginMarkupUtility() {
  const [mode,setMode]=useState<"analyze"|"target">("analyze"),[revenue, setRevenue] = useState("125"), [cost, setCost] = useState("100"),[target,setTarget]=useState("20"); let result="—",error="";
  const incomplete = [cost, mode === "analyze" ? revenue : target].some(value => !value.trim());
  if (incomplete) result = mode === "analyze" ? "Enter revenue and cost to calculate margin." : "Enter cost and target margin to calculate price.";
  else {
    try {
      if (mode === "analyze") {
        const value = calculateMarginAndMarkup(Number(revenue), Number(cost));
        result = `Profit ${money(value.profit)} · Margin ${value.marginPercent === null ? "undefined" : `${value.marginPercent.toFixed(2)}%`} · Markup ${value.markupPercent === null ? "undefined" : `${value.markupPercent.toFixed(2)}%`}`;
      } else {
        const value = requiredSellingPrice(Number(cost), Number(target));
        result = `Required price ${money(value.price)} · Profit ${money(value.profit)}`;
      }
    } catch (cause) { error = cause instanceof Error ? cause.message : "Check revenue, cost and target margin."; }
  }
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Calculation</span><select value={mode} onChange={event=>setMode(event.target.value as typeof mode)}><option value="analyze">Analyze price and cost</option><option value="target">Find price for target margin</option></select></label><div className="utility-chem-grid">{mode==="analyze"?<><Field label="Revenue or selling price ($)" value={revenue} onChange={setRevenue}/><Field label="Cost ($)" value={cost} onChange={setCost}/></>:<><Field label="Cost ($)" value={cost} onChange={setCost}/><Field label="Target margin (%)" value={target} onChange={setTarget}/></>}</div><Result>{result}</Result><ErrorMessage>{error}</ErrorMessage><small>Margin = profit ÷ selling price; required price = cost ÷ (1 − target margin). Markup is profit ÷ cost. Negative profits indicate a loss.</small></div>;
}

export function NpvUtility() {
  const [cashFlows, setCashFlows] = useState("-1000, 300, 400, 500"), [rate, setRate] = useState("8"); let result="—",error="", rows: Array<{ index: number; value: number }> = [];
  try {
    if (!rate.trim()) throw new Error("Enter a discount rate. Use 0 for no discount.");
    result=money(calculateNpv(cashFlows,Number(rate)));
    rows = parseNpvCashFlows(cashFlows).map((value, index) => ({ index, value }));
  }catch(cause){error=cause instanceof Error?cause.message:"Check rate and cash flows.";}
  const updateRow = (index: number, next: number) => {
    if (!Number.isFinite(next)) return;
    const list = parseNpvCashFlows(cashFlows);
    list[index] = next;
    setCashFlows(list.join(", "));
  };
  let irr = "";
  if (!error) try { irr = `${calculateIrr(cashFlows).toFixed(3)}% IRR`; } catch { irr = ""; }
  return <div className="utility-chemistry"><Field label="Cash flows by period ($), starting at time 0" value={cashFlows} onChange={setCashFlows} type="text"/><Field label="Discount rate per period (%)" value={rate} onChange={setRate}/><Result>{`${result} NPV`}</Result>{irr && <p className="utility-finance-detail">{irr}</p>}<ErrorMessage>{error}</ErrorMessage>{rows.length>0&&!error&&<div className="utility-cashflow-timeline" aria-label="Cash-flow timeline"><div className="utility-cashflow-row"><span>Period</span><strong>Amount</strong></div>{rows.map(row => <div key={row.index} className="utility-cashflow-row" data-inflow={row.value >= 0}><span>{row.index === 0 ? "Now" : `Period ${row.index}`}</span><label>Amount<br/><input type="number" step="any" value={row.value} aria-label={`Cash flow for ${row.index === 0 ? "period 0" : `period ${row.index}`}`} data-inflow={row.value >= 0} onChange={event => updateRow(row.index, Number(event.target.value))}/></label></div>)}</div>}<small>Enter an initial cash flow followed by one value per equal-length period; the first value is not discounted. IRR is the rate that sets NPV to zero.</small></div>;
}
