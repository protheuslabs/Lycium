/**
 * Small, non-executable formula language for Spreadsheet Studio.
 *
 * This deliberately supports the workbook operations exposed by the current
 * editor instead of evaluating formula text as JavaScript. Unsupported syntax
 * and references produce spreadsheet errors instead of plausible-looking data.
 */
export interface SpreadsheetSheet {
  id: string;
  name: string;
  data: Record<string, string>;
  numberFormats?: Record<string, string>;
}

type Token =
  | { kind: "number" | "string" | "identifier" | "reference" | "operator"; value: string; sheetName?: string }
  | { kind: "left" | "right" | "comma" | "colon"; value: string };

type Node =
  | { kind: "number"; value: number }
  | { kind: "string"; value: string }
  | { kind: "boolean"; value: boolean }
  | { kind: "reference"; sheetName?: string; address: string }
  | { kind: "range"; start: Extract<Node, { kind: "reference" }>; end: Extract<Node, { kind: "reference" }> }
  | { kind: "unary"; operator: string; value: Node }
  | { kind: "binary"; operator: string; left: Node; right: Node }
  | { kind: "call"; name: string; args: Node[] };

type FormulaValue = number | string | boolean | null | FormulaError | FormulaRange;
interface FormulaError { kind: "error"; code: string }
interface FormulaRange { kind: "range"; values: FormulaValue[] }

const error = (code: string): FormulaError => ({ kind: "error", code });
const isError = (value: FormulaValue): value is FormulaError => typeof value === "object" && value !== null && value.kind === "error";
const isRange = (value: FormulaValue): value is FormulaRange => typeof value === "object" && value !== null && value.kind === "range";
const cellKey = (sheetId: string, address: string) => `${sheetId}!${address.toUpperCase().replaceAll("$", "")}`;

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  while (index < source.length) {
    const rest = source.slice(index);
    const whitespace = rest.match(/^\s+/);
    if (whitespace) { index += whitespace[0].length; continue; }

    const quotedReference = rest.match(/^'((?:[^']|'')+)'!((?:\$?[A-Z]{1,3}\$?\d+))/i);
    if (quotedReference) {
      tokens.push({ kind: "reference", value: quotedReference[2], sheetName: quotedReference[1].replaceAll("''", "'") });
      index += quotedReference[0].length;
      continue;
    }
    const qualifiedReference = rest.match(/^([A-Z_][A-Z\d_]*)!(\$?[A-Z]{1,3}\$?\d+)/i);
    if (qualifiedReference) {
      tokens.push({ kind: "reference", value: qualifiedReference[2], sheetName: qualifiedReference[1] });
      index += qualifiedReference[0].length;
      continue;
    }
    const number = rest.match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i);
    if (number) { tokens.push({ kind: "number", value: number[0] }); index += number[0].length; continue; }
    const string = rest.match(/^"(?:[^"]|"")*"/);
    if (string) { tokens.push({ kind: "string", value: string[0].slice(1, -1).replaceAll('""', '"') }); index += string[0].length; continue; }
    const reference = rest.match(/^\$?[A-Z]{1,3}\$?\d+/i);
    if (reference) { tokens.push({ kind: "reference", value: reference[0] }); index += reference[0].length; continue; }
    const identifier = rest.match(/^[A-Z_][A-Z\d_]*/i);
    if (identifier) { tokens.push({ kind: "identifier", value: identifier[0] }); index += identifier[0].length; continue; }

    const operator = rest.match(/^(?:<=|>=|<>|[+\-*/^%&=<>])/);
    if (operator) { tokens.push({ kind: "operator", value: operator[0] }); index += operator[0].length; continue; }
    const punctuation = rest[0];
    const kind = punctuation === "(" ? "left" : punctuation === ")" ? "right" : punctuation === "," ? "comma" : punctuation === ":" ? "colon" : null;
    if (kind) { tokens.push({ kind, value: punctuation }); index += 1; continue; }
    throw new Error(`Unsupported formula character '${punctuation}'.`);
  }
  return tokens;
}

class FormulaParser {
  private position = 0;
  private readonly tokens: Token[];
  constructor(tokens: Token[]) { this.tokens = tokens; }

  parse(): Node {
    const node = this.parseComparison();
    if (this.position !== this.tokens.length) throw new Error("Unexpected formula input.");
    return node;
  }

  private peek(kind?: Token["kind"], value?: string) {
    const token = this.tokens[this.position];
    return Boolean(token && (!kind || token.kind === kind) && (!value || token.value === value));
  }

  private take(): Token {
    const token = this.tokens[this.position];
    if (!token) throw new Error("Formula ended unexpectedly.");
    this.position += 1;
    return token;
  }

  private parseComparison(): Node {
    let node = this.parseConcatenation();
    while (this.peek("operator") && ["=", "<>", "<", ">", "<=", ">="].includes(this.tokens[this.position].value)) {
      const operator = this.take().value;
      node = { kind: "binary", operator, left: node, right: this.parseConcatenation() };
    }
    return node;
  }

  private parseConcatenation(): Node {
    let node = this.parseAdditive();
    while (this.peek("operator", "&")) node = { kind: "binary", operator: this.take().value, left: node, right: this.parseAdditive() };
    return node;
  }

  private parseAdditive(): Node {
    let node = this.parseMultiplicative();
    while (this.peek("operator") && ["+", "-"].includes(this.tokens[this.position].value)) {
      const operator = this.take().value;
      node = { kind: "binary", operator, left: node, right: this.parseMultiplicative() };
    }
    return node;
  }

  private parseMultiplicative(): Node {
    let node = this.parseUnary();
    while (this.peek("operator") && ["*", "/", "%"].includes(this.tokens[this.position].value)) {
      const operator = this.take().value;
      node = { kind: "binary", operator, left: node, right: this.parseUnary() };
    }
    return node;
  }

  private parsePower(): Node {
    const left = this.parsePrimary();
    if (this.peek("operator", "^")) return { kind: "binary", operator: this.take().value, left, right: this.parseUnary() };
    return left;
  }

  private parseUnary(): Node {
    if (this.peek("operator") && ["+", "-"].includes(this.tokens[this.position].value)) {
      return { kind: "unary", operator: this.take().value, value: this.parseUnary() };
    }
    return this.parsePower();
  }

  private parsePrimary(): Node {
    const token = this.take();
    if (token.kind === "number") return { kind: "number", value: Number(token.value) };
    if (token.kind === "string") return { kind: "string", value: token.value };
    if (token.kind === "reference") {
      const start = { kind: "reference" as const, address: token.value, ...(token.sheetName ? { sheetName: token.sheetName } : {}) };
      if (!this.peek("colon")) return start;
      this.take();
      const endToken = this.take();
      if (endToken.kind !== "reference") throw new Error("A range must end with a cell reference.");
      if (start.sheetName && endToken.sheetName && start.sheetName.toLowerCase() !== endToken.sheetName.toLowerCase()) throw new Error("Ranges across different sheets are not supported.");
      const end = { kind: "reference" as const, address: endToken.value, ...((endToken.sheetName ?? start.sheetName) ? { sheetName: endToken.sheetName ?? start.sheetName } : {}) };
      return { kind: "range", start, end };
    }
    if (token.kind === "identifier") {
      const name = token.value.toUpperCase();
      if (name === "TRUE" || name === "FALSE") return { kind: "boolean", value: name === "TRUE" };
      if (!this.peek("left")) throw new Error(`Unknown name '${token.value}'.`);
      this.take();
      const args: Node[] = [];
      if (!this.peek("right")) {
        while (!this.peek("right")) {
          args.push(this.parseComparison());
          if (!this.peek("comma")) break;
          this.take();
        }
      }
      if (!this.peek("right")) throw new Error(`Function ${name} is missing a closing parenthesis.`);
      this.take();
      return { kind: "call", name, args };
    }
    if (token.kind === "left") {
      const node = this.parseComparison();
      if (!this.peek("right")) throw new Error("Missing closing parenthesis.");
      this.take();
      return node;
    }
    throw new Error("Expected a number, cell reference, function, or parenthesized expression.");
  }
}

function parseAddress(value: string): { column: number; row: number; normalized: string } | null {
  const match = value.replaceAll("$", "").toUpperCase().match(/^([A-Z]{1,3})(\d+)$/);
  if (!match) return null;
  const column = [...match[1]].reduce((result, letter) => result * 26 + letter.charCodeAt(0) - 64, 0) - 1;
  const row = Number(match[2]);
  if (column < 0 || column >= 26 || row < 1 || row > 40) return null;
  return { column, row, normalized: `${match[1]}${row}` };
}

function display(value: FormulaValue): string {
  if (isError(value)) return value.code;
  if (isRange(value)) return "#VALUE!";
  if (value === null) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "#NUM!";
  return String(value);
}

function flatten(values: FormulaValue[]): FormulaValue[] {
  return values.flatMap((value) => isRange(value) ? value.values : [value]);
}

/** Evaluate entered cells once, returning visible text keyed by `${sheetId}!${cell}`. */
export function evaluateSpreadsheetWorkbook(sheets: readonly SpreadsheetSheet[]): ReadonlyMap<string, string> {
  const byName = new Map<string, SpreadsheetSheet | null>();
  for (const sheet of sheets) {
    const key = sheet.name.trim().toLocaleLowerCase();
    byName.set(key, byName.has(key) ? null : sheet);
  }
  const cache = new Map<string, FormulaValue>();
  const resolveCell = (sheet: SpreadsheetSheet, address: string, stack: Set<string>): FormulaValue => {
    const parsed = parseAddress(address);
    if (!parsed) return error("#REF!");
    const key = cellKey(sheet.id, parsed.normalized);
    if (stack.has(key)) return error("#CIRC!");
    if (cache.has(key)) return cache.get(key)!;
    const raw = sheet.data[parsed.normalized] ?? sheet.data[address.toUpperCase()] ?? "";
    if (!raw.startsWith("=")) {
      const value = raw.trim() === "" ? null : Number.isFinite(Number(raw)) ? Number(raw) : raw;
      cache.set(key, value);
      return value;
    }
    const nextStack = new Set(stack).add(key);
    let value: FormulaValue;
    try {
      const ast = new FormulaParser(tokenize(raw.slice(1))).parse();
      value = evaluateNode(ast, sheet, nextStack);
      if (typeof value === "number" && !Number.isFinite(value)) value = error("#NUM!");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Formula could not be evaluated.";
      value = error(message.startsWith("Unknown name") ? "#NAME?" : message.includes("Unsupported formula character") ? "#NAME?" : "#ERROR!");
    }
    cache.set(key, value);
    return value;
  };

  const resolveReference = (reference: Extract<Node, { kind: "reference" }>, sheet: SpreadsheetSheet, stack: Set<string>): FormulaValue => {
    const target = reference.sheetName ? byName.get(reference.sheetName.trim().toLocaleLowerCase()) : sheet;
    if (!target) return error("#REF!");
    return resolveCell(target, reference.address, stack);
  };

  const evaluateNode = (node: Node, sheet: SpreadsheetSheet, stack: Set<string>): FormulaValue => {
    if (node.kind === "number") return Number.isFinite(node.value) ? node.value : error("#NUM!");
    if (node.kind === "string" || node.kind === "boolean") return node.value;
    if (node.kind === "reference") return resolveReference(node, sheet, stack);
    if (node.kind === "range") {
      const start = parseAddress(node.start.address); const end = parseAddress(node.end.address);
      if (!start || !end) return error("#REF!");
      const targetName = node.start.sheetName ?? node.end.sheetName;
      const target = targetName ? byName.get(targetName.trim().toLocaleLowerCase()) : sheet;
      if (!target) return error("#REF!");
      const values: FormulaValue[] = [];
      for (let row = Math.min(start.row, end.row); row <= Math.max(start.row, end.row); row += 1) {
        for (let column = Math.min(start.column, end.column); column <= Math.max(start.column, end.column); column += 1) {
          const address = `${String.fromCharCode(65 + column)}${row}`;
          values.push(resolveCell(target, address, stack));
        }
      }
      return { kind: "range", values };
    }
    if (node.kind === "unary") {
      const value = evaluateNode(node.value, sheet, stack);
      if (isError(value)) return value;
      const number = coerceNumber(value);
      if (isError(number)) return number;
      return node.operator === "-" ? -number : number;
    }
    if (node.kind === "binary") {
      const left = evaluateNode(node.left, sheet, stack);
      if (isError(left)) return left;
      const right = evaluateNode(node.right, sheet, stack);
      if (isError(right)) return right;
      if (node.operator === "&") return `${left ?? ""}${right ?? ""}`;
      if (["=", "<>", "<", ">", "<=", ">="].includes(node.operator)) {
        const a = typeof left === "number" && typeof right === "number" ? left : String(left).toLocaleLowerCase();
        const b = typeof left === "number" && typeof right === "number" ? right : String(right).toLocaleLowerCase();
        if (node.operator === "=") return a === b;
        if (node.operator === "<>") return a !== b;
        if (node.operator === "<") return a < b;
        if (node.operator === ">") return a > b;
        if (node.operator === "<=") return a <= b;
        return a >= b;
      }
      const a = coerceNumber(left); const b = coerceNumber(right);
      if (isError(a)) return a;
      if (isError(b)) return b;
      if ((node.operator === "/" || node.operator === "%") && b === 0) return error("#DIV/0!");
      const result = node.operator === "+" ? a + b : node.operator === "-" ? a - b : node.operator === "*" ? a * b : node.operator === "/" ? a / b : node.operator === "%" ? a % b : Math.pow(a, b);
      return Number.isFinite(result) ? result : error("#NUM!");
    }
    if (node.name === "IF") {
      if (node.args.length < 2 || node.args.length > 3) return error("#VALUE!");
      const condition = evaluateNode(node.args[0], sheet, stack);
      if (isError(condition)) return condition;
      const branch = truthy(condition) ? node.args[1] : node.args[2];
      return branch ? evaluateNode(branch, sheet, stack) : false;
    }
    const args = node.args.map((arg) => evaluateNode(arg, sheet, stack));
    const failed = flatten(args).find(isError);
    if (failed) return failed;
    const values = flatten(args);
    if (node.name === "AND" || node.name === "OR") {
      if (!values.length) return error("#VALUE!");
      return node.name === "AND" ? values.every(truthy) : values.some(truthy);
    }
    if (node.name === "NOT") return values.length === 1 ? !truthy(values[0]) : error("#VALUE!");
    const numeric = values.filter((value) => typeof value === "number") as number[];
    if (node.name === "ABS") {
      if (args.length !== 1) return error("#VALUE!");
      const number = coerceNumber(args[0]);
      return isError(number) ? number : Math.abs(number);
    }
    if (node.name === "COUNTA") return values.filter((value) => value !== null).length;
    if (node.name === "COUNT") return numeric.length;
    if (!["SUM", "AVG", "AVERAGE", "MIN", "MAX", "MEDIAN"].includes(node.name)) return error("#NAME?");
    if (!numeric.length) return node.name === "SUM" ? 0 : node.name === "MIN" || node.name === "MAX" ? 0 : error("#DIV/0!");
    if (node.name === "SUM") return numeric.reduce((sum, value) => sum + value, 0);
    if (node.name === "AVG" || node.name === "AVERAGE") return numeric.reduce((sum, value) => sum + value, 0) / numeric.length;
    if (node.name === "MIN") return Math.min(...numeric);
    if (node.name === "MAX") return Math.max(...numeric);
    const sorted = [...numeric].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  };

  const truthy = (value: FormulaValue) => isError(value) ? false : isRange(value) ? value.values.length > 0 : Boolean(value);
  const coerceNumber = (value: FormulaValue): number | FormulaError => {
    if (typeof value === "number") return value;
    if (value === null) return 0;
    if (typeof value === "boolean") return value ? 1 : 0;
    if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
    return error("#VALUE!");
  };

  const results = new Map<string, string>();
  for (const sheet of sheets) {
    for (const address of Object.keys(sheet.data)) {
      const parsed = parseAddress(address);
      if (parsed) results.set(cellKey(sheet.id, parsed.normalized), display(resolveCell(sheet, parsed.normalized, new Set())));
    }
  }
  return results;
}

export function spreadsheetCellKey(sheetId: string, address: string): string {
  return cellKey(sheetId, address);
}

export type SpreadsheetColumnType = "Empty" | "Number" | "Boolean" | "Text" | "Mixed";

export interface SpreadsheetColumnProfile {
  address: string;
  label: string;
  type: SpreadsheetColumnType;
  populated: number;
  missing: number;
  unique: number;
  duplicates: number;
  numeric?: { min: number; max: number; mean: number };
}

export interface SpreadsheetDataProfile {
  records: number;
  blankRows: number;
  columns: SpreadsheetColumnProfile[];
}

function columnIndexFromAddress(address: string): number | null {
  const match = address.trim().toUpperCase().match(/^([A-Z]+)\d+$/);
  if (!match) return null;
  return [...match[1]].reduce((total, character) => total * 26 + character.charCodeAt(0) - 64, 0) - 1;
}

function spreadsheetColumnName(index: number): string {
  let value = index + 1;
  let result = "";
  while (value > 0) {
    value -= 1;
    result = String.fromCharCode(65 + value % 26) + result;
    value = Math.floor(value / 26);
  }
  return result;
}

/** Profiles evaluated values in the active sheet without mutating its source data. */
export function profileSpreadsheetSheet(
  sheet: SpreadsheetSheet,
  evaluatedCells: ReadonlyMap<string, string>,
  firstRowIsHeader = true,
): SpreadsheetDataProfile {
  let lastRow = 1;
  let lastColumn = 0;
  for (const [address, source] of Object.entries(sheet.data)) {
    if (!source.trim()) continue;
    const match = address.toUpperCase().match(/^([A-Z]+)(\d+)$/);
    if (!match) continue;
    const column = columnIndexFromAddress(address);
    const row = Number(match[2]);
    if (column !== null && row > 0) {
      lastColumn = Math.max(lastColumn, column);
      lastRow = Math.max(lastRow, row);
    }
  }

  const firstRecordRow = firstRowIsHeader ? 2 : 1;
  const records = Math.max(0, lastRow - firstRecordRow + 1);
  const valueAt = (column: number, row: number) => {
    const address = `${spreadsheetColumnName(column)}${row}`;
    return evaluatedCells.get(cellKey(sheet.id, address)) ?? sheet.data[address] ?? "";
  };
  const columns = Array.from({ length: lastColumn + 1 }, (_, column): SpreadsheetColumnProfile => {
    const address = spreadsheetColumnName(column);
    const label = firstRowIsHeader ? valueAt(column, 1).trim() || address : address;
    const values = Array.from({ length: records }, (_, index) => valueAt(column, firstRecordRow + index).trim());
    const populatedValues = values.filter(Boolean);
    const uniqueValues = new Set(populatedValues);
    const kinds = new Set(populatedValues.map((value) => {
      if (/^(true|false)$/i.test(value)) return "Boolean";
      if (Number.isFinite(Number(value))) return "Number";
      return "Text";
    }));
    const numericValues = populatedValues.filter((value) => Number.isFinite(Number(value))).map(Number);
    const type: SpreadsheetColumnType = kinds.size === 0 ? "Empty" : kinds.size === 1 ? [...kinds][0] as SpreadsheetColumnType : "Mixed";
    return {
      address,
      label,
      type,
      populated: populatedValues.length,
      missing: records - populatedValues.length,
      unique: uniqueValues.size,
      duplicates: populatedValues.length - uniqueValues.size,
      ...(numericValues.length ? {
        numeric: {
          min: Math.min(...numericValues),
          max: Math.max(...numericValues),
          mean: numericValues.reduce((sum, value) => sum + value, 0) / numericValues.length,
        },
      } : {}),
    };
  });
  let blankRows = 0;
  for (let row = firstRecordRow; row <= lastRow; row += 1) {
    if (columns.every((column) => !valueAt(column.address.charCodeAt(0) - 65, row).trim())) blankRows += 1;
  }
  return { records, blankRows, columns };
}

export interface SpreadsheetCleanOptions {
  firstRowIsHeader: boolean;
  trimText: boolean;
  removeBlankRows: boolean;
}

/** Builds a non-destructive CSV export from the evaluated values in a sheet. */
export function buildCleanSpreadsheetCsv(
  sheet: SpreadsheetSheet,
  evaluatedCells: ReadonlyMap<string, string>,
  options: SpreadsheetCleanOptions,
): string {
  let lastRow = 1;
  let lastColumn = 0;
  for (const address of Object.keys(sheet.data)) {
    const match = address.toUpperCase().match(/^([A-Z]+)(\d+)$/);
    if (!match) continue;
    const column = columnIndexFromAddress(address);
    if (column !== null) {
      lastColumn = Math.max(lastColumn, column);
      lastRow = Math.max(lastRow, Number(match[2]));
    }
  }
  const rows = Array.from({ length: lastRow }, (_, rowIndex) => Array.from({ length: lastColumn + 1 }, (_, column) => {
    const address = `${spreadsheetColumnName(column)}${rowIndex + 1}`;
    const value = evaluatedCells.get(cellKey(sheet.id, address)) ?? sheet.data[address] ?? "";
    return options.trimText ? value.trim() : value;
  }));
  const headerIndex = options.firstRowIsHeader ? 0 : -1;
  const cleanedRows = rows.filter((row, index) => index === headerIndex || !options.removeBlankRows || row.some((value) => value !== ""));
  return cleanedRows.map((row) => row.map((value) => `"${value.replace(/"/g, '""')}"`).join(",")).join("\r\n");
}
