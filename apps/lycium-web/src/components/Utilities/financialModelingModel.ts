import { amortizeLoan, type ModelLoan } from "./loanAmortization";
import { evaluateSpreadsheetWorkbook, spreadsheetCellKey } from "./spreadsheetStudioModel";

export interface RevenueStream { id: string; name: string; monthOneRevenue: number; growthPct: number; variableCostPct: number }
export interface RecurringExpense { id: string; name: string; monthlyAmount: number; monthlyGrowthPct: number }
export interface CapitalExpense { id: string; name: string; amount: number; month: number }
export interface FinancingEvent { id: string; name: string; amount: number; month: number }
export interface FinancialScenario { id: string; name: string; revenueMultiplier: number; growthAdjustmentPct: number; expenseMultiplier: number; capitalMultiplier: number }
export interface FinancialModelDocument {
  schemaVersion: 1;
  id: string;
  title: string;
  currency: string;
  horizonMonths: number;
  initialCash: number;
  revenueStreams: RevenueStream[];
  operatingExpenses: RecurringExpense[];
  personnelExpenses: RecurringExpense[];
  capitalExpenses: CapitalExpense[];
  financing: FinancingEvent[];
  loans?: ModelLoan[];
  scenarios: FinancialScenario[];
  updatedAt: string;
}
export interface FinancialMonth {
  month: number;
  revenue: number;
  variableCosts: number;
  operatingExpenses: number;
  personnel: number;
  capitalExpenses: number;
  financing: number;
  netOperating: number;
  netCashFlow: number;
  endingCash: number;
}

const id = () => crypto.randomUUID();
export function createFinancialModel(title = "Untitled financial model"): FinancialModelDocument {
  return {
    schemaVersion: 1, id: id(), title, currency: "USD", horizonMonths: 12, initialCash: 50_000,
    revenueStreams: [{ id: id(), name: "Product revenue", monthOneRevenue: 8_000, growthPct: 4, variableCostPct: 20 }],
    operatingExpenses: [{ id: id(), name: "Operating expenses", monthlyAmount: 4_500, monthlyGrowthPct: 1 }],
    personnelExpenses: [{ id: id(), name: "Team payroll", monthlyAmount: 6_000, monthlyGrowthPct: 0 }],
    capitalExpenses: [{ id: id(), name: "Equipment", amount: 2_000, month: 1 }],
    financing: [], loans: [],
    scenarios: [
      { id: id(), name: "Base case", revenueMultiplier: 1, growthAdjustmentPct: 0, expenseMultiplier: 1, capitalMultiplier: 1 },
      { id: id(), name: "Optimistic", revenueMultiplier: 1.2, growthAdjustmentPct: 2, expenseMultiplier: 0.95, capitalMultiplier: 1 },
      { id: id(), name: "Conservative", revenueMultiplier: 0.8, growthAdjustmentPct: -1, expenseMultiplier: 1.05, capitalMultiplier: 1.1 },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export function projectScenario(document: FinancialModelDocument, scenario: FinancialScenario): FinancialMonth[] {
  // Use Spreadsheet Studio's non-executable formula language as the calculation
  // engine so financial projections share its explicit dependency/error rules.
  const sheetId = `projection-${scenario.id}`;
  const data: Record<string, string> = { A1: "Month", B1: "Revenue", C1: "Variable costs", D1: "Operating expenses", E1: "Personnel", F1: "Capital expense", G1: "Financing", H1: "Net operating", I1: "Net cash flow", J1: "Ending cash" };
  const number = (value: number) => Number.isFinite(value) ? String(value) : "0";
  const sum = (terms: string[]) => terms.length ? `SUM(${terms.join(",")})` : "0";
  const schedules = (document.loans ?? []).map(loan => ({ loan, payments: amortizeLoan(loan) }));
  for (let index = 0; index < document.horizonMonths; index += 1) {
    const month = index + 1;
    const row = month + 1;
    const revenueTerms = document.revenueStreams.map(stream => `(${number(stream.monthOneRevenue)}*${number(scenario.revenueMultiplier)}*(1+${number(Math.max(-99, stream.growthPct + scenario.growthAdjustmentPct) / 100)})^${index})`);
    const variableTerms = document.revenueStreams.map(stream => `(${number(stream.monthOneRevenue)}*${number(scenario.revenueMultiplier)}*(1+${number(Math.max(-99, stream.growthPct + scenario.growthAdjustmentPct) / 100)})^${index}*${number(stream.variableCostPct / 100)})`);
    const operatingTerms = document.operatingExpenses.map(item => `(${number(item.monthlyAmount)}*${number(scenario.expenseMultiplier)}*(1+${number(Math.max(-99, item.monthlyGrowthPct) / 100)})^${index})`);
    const personnelTerms = document.personnelExpenses.map(item => `(${number(item.monthlyAmount)}*${number(scenario.expenseMultiplier)}*(1+${number(Math.max(-99, item.monthlyGrowthPct) / 100)})^${index})`);
    const capexTerms = document.capitalExpenses.filter(item => item.month === month).map(item => `(${number(item.amount)}*${number(scenario.capitalMultiplier)})`);
    const financingTerms = [
      ...document.financing.filter(item => item.month === month).map(item => number(item.amount)),
      ...schedules.flatMap(({ loan, payments }) => [
        ...(loan.startMonth === month ? [number(loan.principal)] : []),
        ...payments.filter(payment => payment.month === month).map(payment => number(-payment.payment)),
      ]),
    ];
    data[`A${row}`] = String(month);
    data[`B${row}`] = `=${sum(revenueTerms)}`;
    data[`C${row}`] = `=${sum(variableTerms)}`;
    data[`D${row}`] = `=${sum(operatingTerms)}`;
    data[`E${row}`] = `=${sum(personnelTerms)}`;
    data[`F${row}`] = `=${sum(capexTerms)}`;
    data[`G${row}`] = `=${sum(financingTerms)}`;
    data[`H${row}`] = `=B${row}-C${row}-D${row}-E${row}`;
    data[`I${row}`] = `=H${row}-F${row}+G${row}`;
    data[`J${row}`] = month === 1 ? `=${number(document.initialCash)}+I${row}` : `=J${row - 1}+I${row}`;
  }
  const calculated = evaluateSpreadsheetWorkbook([{ id: sheetId, name: scenario.name || "Scenario", data }]);
  const cell = (column: string, month: number) => {
    const raw = calculated.get(spreadsheetCellKey(sheetId, `${column}${month + 1}`));
    const value = Number(raw);
    if (raw === undefined || !Number.isFinite(value)) throw new Error(`Spreadsheet formula engine returned ${raw ?? "no result"} for ${column}${month + 1}.`);
    return value;
  };
  return Array.from({ length: document.horizonMonths }, (_, index) => ({
    month: index + 1,
    revenue: cell("B", index + 1), variableCosts: cell("C", index + 1), operatingExpenses: cell("D", index + 1), personnel: cell("E", index + 1),
    capitalExpenses: cell("F", index + 1), financing: cell("G", index + 1), netOperating: cell("H", index + 1), netCashFlow: cell("I", index + 1), endingCash: cell("J", index + 1),
  }));
}

export function scenarioSummary(rows: FinancialMonth[], initialCash = rows[0] ? rows[0].endingCash - rows[0].netCashFlow : 0) {
  return {
    endingCash: rows.at(-1)?.endingCash ?? 0,
    breakEvenMonth: rows.find(row => row.netOperating >= 0)?.month ?? null,
    cashExhaustionMonth: initialCash < 0 ? 0 : rows.find(row => row.endingCash < 0)?.month ?? null,
    minimumCash: Math.min(initialCash, ...rows.map(row => row.endingCash)),
  };
}

export function financialProjectionCsv(entries: Array<{ scenario: string; rows: FinancialMonth[] }>): string {
  const header = ["Scenario", "Month", "Revenue", "Variable costs", "Operating expenses", "Personnel", "Capital expenses", "Financing", "Net operating", "Net cash flow", "Ending cash"];
  const cell = (value: string | number) => {
    let text = String(value);
    if (typeof value === "string" && /^[\s]*[=+@-]/.test(text)) text = `'${text}`;
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return [header, ...entries.flatMap(({ scenario, rows }) => rows.map(row => [scenario, row.month, row.revenue, row.variableCosts, row.operatingExpenses, row.personnel, row.capitalExpenses, row.financing, row.netOperating, row.netCashFlow, row.endingCash]))]
    .map(row => row.map(cell).join(",")).join("\r\n");
}

export function validateFinancialModel(value: unknown): FinancialModelDocument {
  if (!value || typeof value !== "object") throw new Error("Financial model must be a JSON object.");
  const doc = value as Partial<FinancialModelDocument>;
  if (doc.schemaVersion !== 1 || typeof doc.id !== "string" || typeof doc.title !== "string" || typeof doc.currency !== "string" || !/^[A-Z]{3}$/.test(doc.currency)) throw new Error("Unsupported financial model document or currency.");
  if (!Number.isInteger(doc.horizonMonths) || doc.horizonMonths! < 1 || doc.horizonMonths! > 36 || !Number.isFinite(doc.initialCash)) throw new Error("Projection horizon must be 1–36 months and starting cash must be finite.");
  if (doc.loans !== undefined && (!Array.isArray(doc.loans) || doc.loans.length > 10)) throw new Error("Invalid loan collection.");
  const arrays = [doc.revenueStreams, doc.operatingExpenses, doc.personnelExpenses, doc.capitalExpenses, doc.financing, doc.scenarios];
  if (arrays.some(items => !Array.isArray(items) || items.length > 10)) throw new Error("Financial model contains an invalid or oversized collection (10 lines per category maximum).");
  const ids = new Set<string>();
  const records = [...doc.revenueStreams!, ...doc.operatingExpenses!, ...doc.personnelExpenses!, ...doc.capitalExpenses!, ...doc.financing!, ...doc.scenarios!, ...(doc.loans ?? [])];
  for (const item of records as unknown as Array<Record<string, unknown>>) {
    if (!item || typeof item.id !== "string" || !item.id || ids.has(item.id) || typeof item.name !== "string" || !item.name.trim() || item.name.length > 100) throw new Error("Every financial assumption needs a unique ID and a short name.");
    ids.add(item.id);
    for (const [key, field] of Object.entries(item)) if (key !== "id" && key !== "name" && typeof field === "number" && !Number.isFinite(field)) throw new Error(`Financial assumption ${key} must be finite.`);
  }
  const finiteFields = (items: object[], fields: string[]) => items.every(item => fields.every(field => typeof (item as Record<string, unknown>)[field] === "number" && Number.isFinite((item as Record<string, number>)[field])));
  if (!finiteFields(doc.revenueStreams!, ["monthOneRevenue", "growthPct", "variableCostPct"]) ||
      !finiteFields([...doc.operatingExpenses!, ...doc.personnelExpenses!], ["monthlyAmount", "monthlyGrowthPct"]) ||
      !finiteFields([...doc.capitalExpenses!, ...doc.financing!], ["amount", "month"]) ||
      !finiteFields(doc.scenarios!, ["revenueMultiplier", "growthAdjustmentPct", "expenseMultiplier", "capitalMultiplier"]) ||
      !finiteFields(doc.loans ?? [], ["principal", "annualRate", "months", "startMonth"])) throw new Error("Financial assumptions must be present and finite numbers.");
  const validPercent = (v: number) => v >= -99 && v <= 1000;
  if (doc.revenueStreams!.some(x => x.monthOneRevenue < 0 || !validPercent(x.growthPct) || x.variableCostPct < 0 || x.variableCostPct > 100)) throw new Error("Revenue, growth, or variable cost assumptions are outside supported limits.");
  if ([...doc.operatingExpenses!, ...doc.personnelExpenses!].some(x => x.monthlyAmount < 0 || !validPercent(x.monthlyGrowthPct))) throw new Error("Recurring expense assumptions are outside supported limits.");
  if (doc.capitalExpenses!.some(x => x.amount < 0 || !Number.isInteger(x.month) || x.month < 1 || x.month > doc.horizonMonths!)) throw new Error("Capital expenses must have nonnegative amounts and a month inside the projection.");
  if (doc.financing!.some(x => !Number.isInteger(x.month) || x.month < 1 || x.month > doc.horizonMonths!)) throw new Error("Financing events must have a month inside the projection.");
  if ((doc.loans ?? []).some(loan => !Number.isInteger(loan.startMonth) || loan.startMonth < 1 ||
    loan.startMonth > doc.horizonMonths! || !amortizeLoan(loan).length)) throw new Error("Loan terms are outside supported limits.");
  if (doc.scenarios!.length < 1 || doc.scenarios!.some(x => x.revenueMultiplier < 0 || x.expenseMultiplier < 0 || x.capitalMultiplier < 0 || !validPercent(x.growthAdjustmentPct))) throw new Error("Each scenario requires supported, nonnegative adjustment factors.");
  return doc as FinancialModelDocument;
}
