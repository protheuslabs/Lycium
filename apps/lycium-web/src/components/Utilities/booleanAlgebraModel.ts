export type BoolAst =
  | { type: "const"; value: boolean }
  | { type: "var"; name: string }
  | { type: "not"; child: BoolAst }
  | { type: "bin"; op: "AND" | "OR" | "XOR" | "NAND" | "NOR" | "IMPLIES"; left: BoolAst; right: BoolAst };

export type TruthRow = { inputs: Record<string, boolean>; bits: number; mintermIndex: number; output: boolean };

export type BooleanAnalysis = {
  variables: string[];
  rows: TruthRow[];
  minterms: number[];
  maxterms: number[];
  canonicalSop: string;
  canonicalPos: string;
  simplifiedSop: string;
  ast: BoolAst;
};

type Token =
  | { kind: "id"; value: string }
  | { kind: "op"; value: "AND" | "OR" | "XOR" | "NAND" | "NOR" | "IMPLIES" | "NOT" }
  | { kind: "lparen" }
  | { kind: "rparen" }
  | { kind: "postfix-not" };

function tokenizeBoolean(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i]!;
    if (/\s/.test(ch)) { i += 1; continue; }
    if (ch === "(") { tokens.push({ kind: "lparen" }); i += 1; continue; }
    if (ch === ")") { tokens.push({ kind: "rparen" }); i += 1; continue; }
    if (ch === "'") { tokens.push({ kind: "postfix-not" }); i += 1; continue; }
    if (ch === "!" || ch === "~" || ch === "¬") {
      tokens.push({ kind: "op", value: "NOT" });
      i += 1;
      continue;
    }
    if (input.startsWith("&&", i)) { tokens.push({ kind: "op", value: "AND" }); i += 2; continue; }
    if (input.startsWith("||", i)) { tokens.push({ kind: "op", value: "OR" }); i += 2; continue; }
    if (input.startsWith("->", i) || ch === "→") { tokens.push({ kind: "op", value: "IMPLIES" }); i += ch === "→" ? 1 : 2; continue; }
    if (ch === "&" || ch === "*" || ch === "·" || ch === "∧") { tokens.push({ kind: "op", value: "AND" }); i += 1; continue; }
    if (ch === "|" || ch === "+" || ch === "∨") { tokens.push({ kind: "op", value: "OR" }); i += 1; continue; }
    if (ch === "^" || ch === "⊕") { tokens.push({ kind: "op", value: "XOR" }); i += 1; continue; }
    if (/[A-Za-z01]/.test(ch)) {
      let end = i + 1;
      if (/[A-Za-z]/.test(ch)) {
        while (end < input.length && /[A-Za-z0-9_]/.test(input[end]!)) end += 1;
      }
      const word = input.slice(i, end);
      const upper = word.toUpperCase();
      if (upper === "AND") tokens.push({ kind: "op", value: "AND" });
      else if (upper === "OR") tokens.push({ kind: "op", value: "OR" });
      else if (upper === "XOR") tokens.push({ kind: "op", value: "XOR" });
      else if (upper === "NAND") tokens.push({ kind: "op", value: "NAND" });
      else if (upper === "NOR") tokens.push({ kind: "op", value: "NOR" });
      else if (upper === "IMPLIES") tokens.push({ kind: "op", value: "IMPLIES" });
      else if (upper === "NOT") tokens.push({ kind: "op", value: "NOT" });
      else if (upper === "TRUE" || word === "1") tokens.push({ kind: "id", value: "1" });
      else if (upper === "FALSE" || word === "0") tokens.push({ kind: "id", value: "0" });
      else {
        // Support multi-letter word only if keyword matched, otherwise split consecutive single variables like AB cleanly
        if (word.length > 1 && /^[A-Za-z]+$/.test(word)) {
          for (const letter of word) tokens.push({ kind: "id", value: letter });
        } else {
          tokens.push({ kind: "id", value: word });
        }
      }
      i = end;
      continue;
    }
    throw new Error(`Unexpected symbol "${ch}" in boolean expression.`);
  }
  // Normalize postfix `'`, AND insert implicit AND between adjacent identifiers / parens (e.g. A B -> A AND B)
  const out: Token[] = [];
  for (let idx = 0; idx < tokens.length; idx += 1) {
    const tok = tokens[idx]!;
    const prev = out[out.length - 1];
    const prevEndsExpr = prev && (prev.kind === "id" || prev.kind === "rparen" || prev.kind === "postfix-not");
    const currStartsExpr = tok.kind === "id" || tok.kind === "lparen" || (tok.kind === "op" && tok.value === "NOT");
    if (prevEndsExpr && currStartsExpr) {
      // Check carefully: postfix ' handled as standalone token check below
      if (tok.kind !== "op" || tok.value === "NOT") out.push({ kind: "op", value: "AND" });
    }
    out.push(tok);
  }
  return out;
}

export function parseBooleanExpression(raw: string): BoolAst {
  if (!raw.trim()) throw new Error("Enter a boolean expression such as (A AND B) OR NOT C.");
  if (raw.length > 1000) throw new Error("Limit boolean expressions to 1,000 characters.");
  const tokens = tokenizeBoolean(raw);
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];
  const peekOp = (...ops: Array<Extract<Token, { kind: "op" }>["value"]>): boolean => {
    const t = peek();
    return Boolean(t && t.kind === "op" && ops.includes(t.value));
  };

  function parseImplies(): BoolAst {
    const left = parseOr();
    if (!peekOp("IMPLIES")) return left;
    consume();
    return { type: "bin", op: "IMPLIES", left, right: parseImplies() };
  }

  function parseOr(): BoolAst {
    let left = parseXor();
    while (peekOp("OR", "NOR")) {
      const op = (consume() as { kind: "op"; value: "OR" | "NOR" }).value;
      left = { type: "bin", op, left, right: parseXor() };
    }
    return left;
  }

  function parseXor(): BoolAst {
    let left = parseAnd();
    while (peekOp("XOR")) {
      consume();
      left = { type: "bin", op: "XOR", left, right: parseAnd() };
    }
    return left;
  }

  function parseAnd(): BoolAst {
    let left = parseUnary();
    while (peekOp("AND", "NAND")) {
      const op = (consume() as { kind: "op"; value: "AND" | "NAND" }).value;
      left = { type: "bin", op, left, right: parseUnary() };
    }
    return left;
  }

  function parseUnary(): BoolAst {
    if (peekOp("NOT")) {
      consume();
      return { type: "not", child: parseUnary() };
    }
    let expression = parsePrimary();
    while (peek()?.kind === "postfix-not") { consume(); expression = { type: "not", child: expression }; }
    return expression;
  }

  function parsePrimary(): BoolAst {
    const tok = consume();
    if (!tok) throw new Error("Unexpected end of boolean expression.");
    if (tok.kind === "lparen") {
      const inner = parseImplies();
      if (consume()?.kind !== "rparen") throw new Error("Missing closing parenthesis ')'.");
      return inner;
    }
    if (tok.kind === "id") {
      if (tok.value === "1") return { type: "const", value: true };
      if (tok.value === "0") return { type: "const", value: false };
      return { type: "var", name: tok.value };
    }
    throw new Error(`Unexpected token "${tok.kind === "op" ? tok.value : ")"}" where a variable or '(' was expected.`);
  }

  const ast = parseImplies();
  if (pos < tokens.length) throw new Error("Unexpected extra tokens after expression.");
  return ast;
}

export function collectBooleanVars(ast: BoolAst, out = new Set<string>()): string[] {
  if (ast.type === "var") out.add(ast.name);
  else if (ast.type === "not") collectBooleanVars(ast.child, out);
  else if (ast.type === "bin") {
    collectBooleanVars(ast.left, out);
    collectBooleanVars(ast.right, out);
  }
  return Array.from(out).sort();
}

export function evaluateBoolAst(ast: BoolAst, env: Record<string, boolean>): boolean {
  if (ast.type === "const") return ast.value;
  if (ast.type === "var") return Boolean(env[ast.name]);
  if (ast.type === "not") return !evaluateBoolAst(ast.child, env);
  const l = evaluateBoolAst(ast.left, env);
  const r = evaluateBoolAst(ast.right, env);
  switch (ast.op) {
    case "AND": return l && r;
    case "OR": return l || r;
    case "XOR": return l !== r;
    case "NAND": return !(l && r);
    case "NOR": return !(l || r);
    case "IMPLIES": return !l || r;
  }
}

function formatImplicant(maskBits: string, vars: readonly string[]): string {
  const literals: string[] = [];
  for (let i = 0; i < vars.length; i += 1) {
    if (maskBits[i] === "1") literals.push(vars[i]!);
    else if (maskBits[i] === "0") literals.push(`¬${vars[i]!}`);
  }
  return literals.length ? literals.join("·") : "1";
}

/** Exact Quine-McCluskey minimization for up to 5 variables. */
export function simplifyMinterms(vars: readonly string[], minterms: readonly number[]): string {
  const n = vars.length;
  if (!minterms.length) return "0";
  if (minterms.length === 1 << n) return "1";
  if (n === 0) return minterms.length ? "1" : "0";

  type Implicant = { bits: string; covered: Set<number>; combined: boolean };
  let groups: Implicant[] = minterms.map(m => ({
    bits: m.toString(2).padStart(n, "0"),
    covered: new Set([m]),
    combined: false,
  }));

  const primes: Implicant[] = [];
  while (groups.length) {
    const nextMap = new Map<string, Implicant>();
    for (let i = 0; i < groups.length; i += 1) {
      for (let j = i + 1; j < groups.length; j += 1) {
        const a = groups[i]!;
        const b = groups[j]!;
        let diffPos = -1;
        let diffs = 0;
        for (let k = 0; k < n; k += 1) {
          if (a.bits[k] !== b.bits[k]) { diffs += 1; diffPos = k; if (diffs > 1) break; }
        }
        if (diffs === 1) {
          a.combined = true;
          b.combined = true;
          const merged = `${a.bits.slice(0, diffPos)}-${a.bits.slice(diffPos + 1)}`;
          const cov = new Set([...a.covered, ...b.covered]);
          if (!nextMap.has(merged)) nextMap.set(merged, { bits: merged, covered: cov, combined: false });
        }
      }
    }
    for (const g of groups) {
      if (!g.combined && !primes.some(p => p.bits === g.bits)) primes.push(g);
    }
    groups = Array.from(nextMap.values());
  }

  // Solve the remaining prime implicant chart exactly, preferring fewer
  // terms, then fewer literals. The chart is bounded to 32 minterms.
  const coverage = primes.map(prime => [...prime.covered].reduce((mask, term) => mask | (1 << term), 0));
  const literals = primes.map(prime => prime.bits.replace(/-/g, "").length);
  const owners = new Map(minterms.map(term => [term, primes.map((_, i) => i).filter(i => (coverage[i]! & (1 << term)) !== 0)]));
  const memo = new Map<number, number[]>();
  const solve = (remaining: number): number[] => {
    if (!remaining) return [];
    const known = memo.get(remaining);
    if (known) return known;
    const pivot = minterms.filter(term => (remaining & (1 << term)) !== 0)
      .sort((a, b) => owners.get(a)!.length - owners.get(b)!.length)[0]!;
    let best: number[] | undefined;
    const cost = (indices: number[]) => indices.reduce((total, index) => total + literals[index]!, 0);
    for (const owner of owners.get(pivot)!) {
      const candidate = [owner, ...solve(remaining & ~coverage[owner]!)];
      if (!best || candidate.length < best.length || (candidate.length === best.length && cost(candidate) < cost(best))) best = candidate;
    }
    if (!best) throw new Error("Could not cover the truth table.");
    memo.set(remaining, best);
    return best;
  };
  const selected = solve(minterms.reduce((mask, term) => mask | (1 << term), 0));
  return selected.map(index => formatImplicant(primes[index]!.bits, vars)).join(" + ");
}

export function analyzeBooleanExpression(raw: string): BooleanAnalysis {
  const ast = parseBooleanExpression(raw);
  const variables = collectBooleanVars(ast);
  if (variables.length > 5) throw new Error("Limit boolean expressions to 5 variables or fewer for interactive truth tables.");
  const count = 1 << variables.length;
  const rows: TruthRow[] = [];
  const minterms: number[] = [];
  const maxterms: number[] = [];
  for (let idx = 0; idx < count; idx += 1) {
    const inputs: Record<string, boolean> = {};
    variables.forEach((name, bitPos) => {
      inputs[name] = Boolean((idx >> (variables.length - 1 - bitPos)) & 1);
    });
    const output = evaluateBoolAst(ast, inputs);
    rows.push({ inputs, bits: idx, mintermIndex: idx, output });
    if (output) minterms.push(idx);
    else maxterms.push(idx);
  }
  const canonicalSop = minterms.length
    ? `Σm(${minterms.join(", ")})`
    : "0 (contradiction)";
  const canonicalPos = maxterms.length
    ? `ΠM(${maxterms.join(", ")})`
    : "1 (tautology)";
  const simplifiedSop = simplifyMinterms(variables, minterms);
  return { variables, rows, minterms, maxterms, canonicalSop, canonicalPos, simplifiedSop, ast };
}
