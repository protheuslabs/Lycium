export type StepCommand = "start" | "continue" | "into" | "over" | "out";
export type StepScript = { fileName: string; source: string };
export type StepRequest = { command: StepCommand; source?: string; scripts?: StepScript[]; breakpoints?: number[]; fileBreakpoints?: { fileName: string; line: number }[]; condition?: string; watches?: string[] };
export type StepResult = {
  state: "paused" | "finished" | "error" | "limit";
  fileName?: string; line?: number; column?: number; depth?: number;
  scope?: Record<string, string>; watches?: Record<string, string>; output?: string[]; error?: string;
};

interface Scope { object: { properties: Record<string, unknown> }; parentScope?: Scope }
interface State { node: { loc?: { start: { line: number; column: number }; end: { line: number; column: number } }; type: string }; scope?: Scope }
export interface InterpreterInstance {
  stateStack: State[];
  step(): boolean;
  getScope(): Scope;
  getValueFromScope(name: string): unknown;
  nativeToPseudo(value: unknown): unknown;
  setProperty(object: unknown, name: string, value: unknown): void;
  createObjectProto(proto: unknown): unknown;
  createNativeFunction(fn: (...args: unknown[]) => unknown): unknown;
}
export type InterpreterConstructor = new (source: string, init: (interpreter: InterpreterInstance, global: unknown) => void) => InterpreterInstance;

/** Cooperative interpreter stepping; only statement boundaries are user-visible. */
export class StudioStepper {
  private interpreter?: InterpreterInstance;
  private output: string[] = [];
  private total = 0;
  private points = new Set<number>();
  private files: { fileName: string; start: number; end: number }[] = [];
  private seen = new WeakSet<State>();
  private Interpreter: InterpreterConstructor;
  constructor(Interpreter: InterpreterConstructor) { this.Interpreter = Interpreter; }
  run(request: StepRequest): StepResult {
    try {
      if (request.command === "start") {
        this.output = []; this.total = 0; this.seen = new WeakSet();
        this.files = [];
        let source = request.source ?? "";
        if (request.scripts) {
          let line = 1;
          source = request.scripts.map(script => {
            const lines = script.source.split("\n").length;
            this.files.push({ fileName: script.fileName, start: line, end: line + lines - 1 });
            line += lines + 1;
            return script.source + "\n;";
          }).join("\n");
        }
        this.points = new Set(request.breakpoints ?? []);
        for (const point of request.fileBreakpoints ?? []) {
          const file = this.files.find(item => item.fileName === point.fileName);
          if (file && point.line > 0 && point.line <= file.end - file.start + 1) this.points.add(file.start + point.line - 1);
        }
        this.interpreter = new this.Interpreter(source, (i, global) => {
          const consoleObject = i.createObjectProto(null);
          i.setProperty(consoleObject, "log", i.createNativeFunction((...args) => {
            if (this.output.length < 200) this.output.push(args.map(value => typeof value === "object" ? "[object]" : String(value)).join(" ").slice(0, 1000));
          }));
          i.setProperty(global, "console", consoleObject);
        });
      }
      const i = this.interpreter;
      if (!i) return { state: "error", error: "Start a debugging session first." };
      const depthOf = () => i.stateStack.filter(state => state.node.type === "CallExpression" || state.node.type === "NewExpression").length;
      const startingDepth = depthOf();
      let progressed = false;
      for (let count = 0; count < 250000; count++) {
        const state = i.stateStack[i.stateStack.length - 1];
        const loc = state?.node.loc?.start;
        const boundary = Boolean(loc && /(?:Statement|Declaration)$/.test(state.node.type) && state.node.type !== "BlockStatement" && state.node.type !== "EmptyStatement");
        const changed = boundary && !this.seen.has(state);
        if (boundary) this.seen.add(state);
        // Starting at a statement is a valid pause point too. On subsequent
        // commands advance first so resuming cannot immediately re-hit it.
        if (changed && (progressed || request.command === "start")) {
          const depth = depthOf();
          const hit = this.points.has(loc!.line) && this.conditionMatches(request.condition, i);
          const step = progressed && (request.command === "into" || (request.command === "over" && depth <= startingDepth) || (request.command === "out" && depth < startingDepth));
          if (hit || step || (request.command === "start" && !this.points.size)) {
            const file = this.files.find(item => loc!.line >= item.start && loc!.line <= item.end);
            return { state: "paused", ...(file ? { fileName: file.fileName } : {}), line: file ? loc!.line - file.start + 1 : loc!.line, column: loc!.column + 1, depth, scope: this.scope(i), watches: this.watch(i, request.watches), output: [...this.output] };
          }
        }
        if (!i.step()) return { state: "finished", output: [...this.output] };
        progressed = true;
        if (++this.total > 5000000) break;
      }
      return { state: "limit", output: [...this.output], error: "Execution limit reached. Start a new session." };
    } catch (error) { return { state: "error", error: String(error), output: [...this.output] }; }
  }
  private watch(i: InterpreterInstance, expressions: string[] | undefined) {
    const values: Record<string, string> = Object.create(null);
    for (const expression of (expressions ?? []).slice(0, 30)) {
      const name = expression.trim();
      if (!name) continue;
      // Only read bindings and numeric arithmetic. Never execute user code.
      try {
        const value = this.watchValue(i, name);
        values[name] = value === null || ["string", "number", "boolean", "undefined"].includes(typeof value)
          ? String(value).slice(0, 200) : "[object]";
      } catch (error) { values[name] = error instanceof SyntaxError ? "Unsupported expression" : "Not in scope"; }
    }
    return values;
  }
  private watchValue(i: InterpreterInstance, expression: string): unknown {
    if (expression.length > 200) throw new SyntaxError();
    if (/^[A-Za-z_$][\w$]*$/.test(expression)) return i.getValueFromScope(expression);
    const tokens = expression.match(/(?:\d+(?:\.\d+)?|[A-Za-z_$][\w$]*|[()+*/%-])/g) ?? [];
    if (tokens.join("") !== expression.replace(/\s/g, "")) throw new SyntaxError();
    let pos = 0;
    const atom = (): number => {
      const token = tokens[pos++];
      if (token === "-") return -atom();
      if (token === "(") {
        const value = sum();
        if (tokens[pos++] !== ")") throw new SyntaxError();
        return value;
      }
      if (!token || !/^(?:\d|[A-Za-z_$])/.test(token)) throw new SyntaxError();
      const value = /^\d/.test(token) ? Number(token) : i.getValueFromScope(token);
      if (typeof value !== "number") throw new SyntaxError();
      return value;
    };
    const product = (): number => {
      let value = atom();
      while (["*", "/", "%"].includes(tokens[pos])) {
        const op = tokens[pos++], right = atom();
        value = op === "*" ? value * right : op === "/" ? value / right : value % right;
      }
      return value;
    };
    const sum = (): number => {
      let value = product();
      while (["+", "-"].includes(tokens[pos])) {
        const op = tokens[pos++], right = product();
        value = op === "+" ? value + right : value - right;
      }
      return value;
    };
    const value = sum();
    if (pos !== tokens.length) throw new SyntaxError();
    return value;
  }
  private conditionMatches(condition: string | undefined, i: InterpreterInstance) {
    if (!condition?.trim()) return true;
    // Deliberately limited, side-effect-free comparisons; never evaluate host code.
    const match = condition.trim().match(/^([A-Za-z_$][\w$]*)\s*(===|!==|>=|<=|>|<)\s*(-?\d+(?:\.\d+)?|true|false|null|"[^"]*"|'[^']*')$/);
    if (!match) return false;
    try {
      const a = i.getValueFromScope(match[1]);
      const raw = match[3];
      const b = raw[0] === "'" || raw[0] === '"' ? raw.slice(1, -1) : raw === "true" ? true : raw === "false" ? false : raw === "null" ? null : Number(raw);
      if (match[2] === "===") return a === b;
      if (match[2] === "!==") return a !== b;
      if (typeof a !== "number" || typeof b !== "number") return false;
      return match[2] === ">" ? a > b : match[2] === "<" ? a < b : match[2] === ">=" ? a >= b : a <= b;
    } catch { return false; }
  }
  private scope(i: InterpreterInstance) {
    const result: Record<string, string> = {};
    let scope: Scope | undefined;
    try { scope = i.getScope(); } catch { return result; }
    while (scope && Object.keys(result).length < 100) {
      for (const [name, value] of Object.entries(scope.object.properties)) {
        if (Object.keys(result).length >= 100) break;
        if (!(name in result)) result[name] = value === null || ["string", "number", "boolean", "undefined"].includes(typeof value) ? String(value).slice(0, 200) : "[object]";
      }
      scope = scope.parentScope;
    }
    return result;
  }
}
