"use client";

import { useState, type ReactNode } from "react";
import { calculateBreakEven, calculateLoan, calculateMarginAndMarkup, calculateNpv, compoundBalance, discountedCashFlows, parseNpvCashFlows, requiredMarkupPrice, requiredSellingPrice } from "./FinanceUtilityModel";
import type { CompoundingFrequency } from "./FinanceUtilityModel";
import { UtilityLineChart } from "./UtilityLineChart";

function Field({ label, value, onChange, type = "number" }: { label: string; value: string; onChange: (value: string) => void; type?: "number" | "text" }) { return <label className="utility-chem-field"><span>{label}</span><input type={type} inputMode={type === "number" ? "decimal" : undefined} value={value} onChange={event => onChange(event.target.value)}/></label>; }
function Result({ children }: { children: ReactNode }) { return <div className="utility-chem-result"><output aria-live="polite">{children}</output></div>; }
function ErrorMessage({ children }: { children: ReactNode }) { return children ? <p role="alert">{children}</p> : null; }
function money(value: number, currency = "USD") { return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(value); }
function unitMoney(value: number) {
  if (value !== 0 && Math.abs(value) < 1e-12) return `$${value.toExponential(3)}`;
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 12 }).format(value);
}

export function CompoundInterestUtility() {
  const [principal, setPrincipal] = useState("1000"), [contribution, setContribution] = useState("100"), [rate, setRate] = useState("5"), [years, setYears] = useState("10"), [frequency, setFrequency] = useState<CompoundingFrequency>(12); let result = "—", detail = "", error = "";
  const [timing, setTiming] = useState<"end" | "beginning">("end");
  const incomplete = [principal, contribution, rate, years].some(value => !value.trim());
  if (!incomplete) try { const value = compoundBalance(Number(principal), Number(contribution), Number(rate), Number(years), frequency, timing); result = money(value.balance); detail = `${money(value.contributions)} total contributions · ${money(value.balance - value.contributions)} interest earned · ${value.periods} periods`; } catch (cause) { error = cause instanceof Error ? cause.message : "Check the investment values."; }
  const projectionYears = Array.from({ length: incomplete || error ? 0 : Math.min(Number(years), 20) + 1 }, (_, index) => Number(years) > 20 ? Math.round(index * Number(years) / 20) : index);
  const projection = (() => { try { return projectionYears.map(year => compoundBalance(Number(principal), Number(contribution), Number(rate), year, frequency, timing).balance); } catch { return []; } })();
  const invested = projectionYears.map(year => Number(principal) + Number(contribution) * frequency * year);
  return <div className="utility-chemistry"><div className="utility-chem-grid"><Field label="Initial balance ($)" value={principal} onChange={setPrincipal}/><Field label="Contribution each period ($)" value={contribution} onChange={setContribution}/><Field label="Annual interest rate (%)" value={rate} onChange={setRate}/><Field label="Years" value={years} onChange={setYears}/></div><label className="utility-chem-field"><span>Compounding and contribution frequency</span><select value={frequency} onChange={event=>setFrequency(Number(event.target.value) as CompoundingFrequency)}><option value={1}>Annually</option><option value={2}>Semiannually</option><option value={4}>Quarterly</option><option value={12}>Monthly</option><option value={365}>Daily</option></select></label><label className="utility-chem-field"><span>Contribution timing</span><select value={timing} onChange={event=>setTiming(event.target.value as typeof timing)}><option value="end">End of period</option><option value="beginning">Beginning of period</option></select></label><Result>{result}</Result><p className="utility-finance-detail">{detail}</p><ErrorMessage>{incomplete ? "Enter a balance, contribution, interest rate, and duration to see a projection." : error}</ErrorMessage>{!incomplete&&!error&&<UtilityLineChart title="Projected balance over time" xLabel="Years" yLabel="Balance ($)" series={[{label:"Total balance",values:projection,color:"#5b8def"},{label:"Principal + contributions",values:invested,color:"#64b69c"}]}/>}<small>Contributions are deposited at the {timing} of each compounding period; taxes, fees, and changing rates are excluded.</small></div>;
}

export function LoanCalculatorUtility() {
  const [principal, setPrincipal] = useState("20000"), [rate, setRate] = useState("6"), [months, setMonths] = useState("60"), [extra, setExtra] = useState("0"); let loan: ReturnType<typeof calculateLoan> | null = null, error = "";
  const incomplete = [principal, rate, months, extra].some(value => !value.trim());
  if (!incomplete) try { loan = calculateLoan(Number(principal), Number(rate), Number(months), Number(extra)); } catch (cause) { error = cause instanceof Error ? cause.message : "Check loan terms."; }
  return <div className="utility-chemistry"><div className="utility-chem-grid"><Field label="Loan principal ($)" value={principal} onChange={setPrincipal}/><Field label="Annual interest rate (%)" value={rate} onChange={setRate}/><Field label="Term (months)" value={months} onChange={setMonths}/><Field label="Extra principal each month ($)" value={extra} onChange={setExtra}/></div><Result>{loan ? `${money(loan.monthlyPayment)} / month${Number(extra)>0 ? ` + ${money(Number(extra))} extra principal` : ""}` : "—"}</Result>{loan&&<p className="utility-finance-detail">Total paid {money(loan.totalPaid)} · Total interest {money(loan.totalInterest)}{Number(extra)>0 && ` · Paid off in ${loan.schedule.length} months (${Math.max(0,Number(months)-loan.schedule.length)} months early)`}</p>}<ErrorMessage>{incomplete ? "Enter a principal, annual interest rate, term and extra payment (0 for none) to calculate the loan." : error}</ErrorMessage>{loan&&<details className="utility-loan-schedule"><summary>Amortization schedule ({loan.schedule.length} payments)</summary><div role="region" aria-label="Loan amortization schedule" tabIndex={0}><table><thead><tr><th>Month</th><th>Payment</th><th>Principal</th><th>Interest</th><th>Balance</th></tr></thead><tbody>{loan.schedule.map((row,index)=><tr key={index}><td>{index+1}</td><td>{money(row.payment)}</td><td>{money(row.principal)}</td><td>{money(row.interest)}</td><td>{money(row.balance)}</td></tr>)}</tbody></table></div><button type="button" className="utility-chem-action" onClick={() => { const header = "Month,Payment,Principal,Interest,Balance"; const rows = loan.schedule.map((row, index) => `${index + 1},${row.payment.toFixed(2)},${row.principal.toFixed(2)},${row.interest.toFixed(2)},${row.balance.toFixed(2)}`); const blob = new Blob([[header, ...rows].join(String.fromCharCode(13, 10))], { type: "text/csv" }); const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = "loan-amortization-schedule.csv"; link.click(); URL.revokeObjectURL(url); }}>Download schedule (CSV)</button></details>}<small>Fixed-rate loan with monthly payments. Extra payments reduce principal after interest; the final payment is capped at the remaining amount. Excludes taxes, insurance, and lender fees.</small></div>;
}

export function BreakEvenUtility() {
  const [fixed, setFixed] = useState("10000"), [variable, setVariable] = useState("12"), [price, setPrice] = useState("20");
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
    </div>
    <Result>{calculation ? `${calculation.wholeUnits.toLocaleString()} units` : incomplete ? "Enter all three amounts to calculate break-even." : "—"}</Result>
    <ErrorMessage>{error}</ErrorMessage>
    {calculation && <>
      <p className="utility-finance-detail">Revenue at whole-unit target: {unitMoney(calculation.wholeUnitRevenue)} · Contribution per unit: {unitMoney(calculation.contributionPerUnit)}</p>
      {canPlot && <UtilityLineChart title="Revenue and total costs" xLabel="Units sold" yLabel="Dollars" series={series} marker={{ fraction: calculation.units / end, label: `Break-even ${calculation.units.toFixed(1)} units` }}/>}
    </>}
    <small>The chart marks where revenue equals costs. The sales target rounds up to a whole unit and assumes constant unit price and variable cost.</small>
  </div>;
}

export function MarginMarkupUtility() {
  const [mode,setMode]=useState<"analyze"|"target"|"markup">("analyze"),[revenue, setRevenue] = useState("125"), [cost, setCost] = useState("100"),[target,setTarget]=useState("20"),[markup,setMarkup]=useState("25"); let result="—",error="";
  const incomplete = [cost, mode === "analyze" ? revenue : mode === "target" ? target : markup].some(value => !value.trim());
  if (incomplete) result = mode === "analyze" ? "Enter revenue and cost to calculate margin." : mode === "target" ? "Enter cost and target margin to calculate price." : "Enter cost and target markup to calculate price.";
  else {
    try {
      if (mode === "analyze") {
        const value = calculateMarginAndMarkup(Number(revenue), Number(cost));
        result = `Profit ${money(value.profit)} · Margin ${value.marginPercent === null ? "undefined" : `${value.marginPercent.toFixed(2)}%`} · Markup ${value.markupPercent === null ? "undefined" : `${value.markupPercent.toFixed(2)}%`}`;
      } else {
        const value = mode === "markup" ? requiredMarkupPrice(Number(cost), Number(markup)) : requiredSellingPrice(Number(cost), Number(target));
        result = `Required price ${money(value.price)} · Profit ${money(value.profit)}`;
      }
    } catch (cause) { error = cause instanceof Error ? cause.message : "Check revenue, cost and target margin."; }
  }
  return <div className="utility-chemistry"><label className="utility-chem-field"><span>Calculation</span><select value={mode} onChange={event=>setMode(event.target.value as typeof mode)}><option value="analyze">Analyze price and cost</option><option value="target">Find price for target margin</option><option value="markup">Find price for target markup</option></select></label><div className="utility-chem-grid">{mode==="analyze"?<><Field label="Revenue or selling price ($)" value={revenue} onChange={setRevenue}/><Field label="Cost ($)" value={cost} onChange={setCost}/></>:<><Field label="Cost ($)" value={cost} onChange={setCost}/>{mode === "target" ? <Field label="Target margin (%)" value={target} onChange={setTarget}/> : <Field label="Target markup (%)" value={markup} onChange={setMarkup}/>} </>}</div><Result>{result}</Result><ErrorMessage>{error}</ErrorMessage><small>Margin = profit ÷ selling price; required price = cost ÷ (1 − target margin). Markup is profit ÷ cost. Target prices round up to the next payable cent so rounding never reduces the requested percentage. Negative profits indicate a loss.</small></div>;
}

export function NpvUtility() {
  const [cashFlows, setCashFlows] = useState("-1000, 300, 400, 500"), [rate, setRate] = useState("8");
  const [draftRows, setDraftRows] = useState<string[] | null>(null);
  let result = "—", error = "", rows: string[] = [], discounted: number[] = [];
  try { rows = draftRows ?? parseNpvCashFlows(cashFlows).map(String); }
  catch (cause) { error = cause instanceof Error ? cause.message : "Check cash flows."; }
  try {
    if (!rate.trim()) throw new Error("Enter a discount rate. Use 0 for no discount.");
    result = money(calculateNpv(cashFlows, Number(rate)));
    discounted = discountedCashFlows(cashFlows, Number(rate));
  } catch(cause) { error = cause instanceof Error ? cause.message : "Check rate and cash flows."; }
  const updateRow = (index: number, next: string) => {
    const list = rows.map((row, i) => i === index ? next : row);
    setDraftRows(list);
    setCashFlows(list.join(", "));
  };
  return <div className="utility-chemistry">
    <Field label="Cash flows by period ($), starting at time 0" value={cashFlows} onChange={value => { setDraftRows(null); setCashFlows(value); }} type="text"/>
    <Field label="Discount rate per period (%)" value={rate} onChange={setRate}/>
    <Result>{`${result} NPV`}</Result><ErrorMessage>{error}</ErrorMessage>
    {rows.length > 0 && <div className="utility-cashflow-timeline" aria-label="Cash-flow timeline">
      <div className="utility-cashflow-row"><span>Period</span><strong>Amount</strong><strong>Present value</strong></div>
      {rows.map((row, index) => <div key={index} className="utility-cashflow-row" data-inflow={!!row.trim() && Number(row) >= 0}>
        <span>{index === 0 ? "Now" : `Period ${index}`}</span>
        <label>Amount<br/><input type="number" step="any" value={row} aria-label={`Cash flow for period ${index}`} onChange={event => updateRow(index, event.target.value)}/></label>
        <span style={{ minWidth: 0, overflowWrap: "anywhere" }} aria-label={`Present value for period ${index}`}>{discounted[index] === undefined ? "—" : money(discounted[index])}</span>
      </div>)}
    </div>}
    <small>Enter an initial cash flow followed by one value per equal-length period; the first value is not discounted.</small>
  </div>;
}
