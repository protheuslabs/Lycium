export type RegexFlag = "g" | "i" | "m" | "s" | "u";

export type RegexMatchEntry = {
  index: number;
  end: number;
  text: string;
  groups: Array<string | null>;
  namedGroups: Record<string, string | null>;
};

export type RegexExplanationToken = {
  token: string;
  meaning: string;
};

export type RegexAnalysis = {
  valid: true;
  matches: RegexMatchEntry[];
  segments: Array<{ text: string; matched: boolean; matchIndex?: number }>;
  tokens: RegexExplanationToken[];
  truncated: boolean;
} | {
  valid: false;
  error: string;
  tokens: RegexExplanationToken[];
};

export type RegexPreset = { id: string; label: string; pattern: string; flags: RegexFlag[]; sample: string };

export const REGEX_PRESETS: readonly RegexPreset[] = [
  { id: "course", label: "Course codes", pattern: "([A-Z]{2,4})\\s*-?\\s*(\\d{3,4}[A-Z]?)", flags: ["g", "i"], sample: "Take CHEM 101, bio-204L, and CS310 next term." },
  { id: "email", label: "Email addresses", pattern: "([\\w.+-]+)@([\\w-]+\\.[\\w.-]+)", flags: ["g"], sample: "Email alex.chen@campus.edu or help-desk@lycium.org." },
  { id: "date", label: "Dates (YYYY-MM-DD)", pattern: "(\\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])", flags: ["g"], sample: "Midterm: 2026-10-14 · Lab final: 2026-12-09 (invalid: 2026-13-40)" },
  { id: "hex", label: "Hex colors", pattern: "#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\\b", flags: ["g"], sample: "Palette: #2563eb, #0f172a, and #f97." },
];

const ESCAPE_MAP: Record<string, string> = {
  d: "Any digit (0–9)",
  D: "Any non-digit character",
  w: "Any word character (letters, digits, underscore)",
  W: "Any non-word character",
  s: "Any whitespace (space, tab, newline)",
  S: "Any non-whitespace character",
  b: "Word boundary",
  B: "Non-word boundary",
  n: "Newline",
  t: "Tab character",
};

export function explainRegexPattern(pattern: string): RegexExplanationToken[] {
  const out: RegexExplanationToken[] = [];
  let i = 0;
  while (i < pattern.length) {
    const ch = pattern[i]!;
    if (ch === "\\" && i + 1 < pattern.length) {
      const next = pattern[i + 1]!;
      out.push({ token: `\\${next}`, meaning: ESCAPE_MAP[next] ?? `Escaped literal "${next}"` });
      i += 2;
      continue;
    }
    if (ch === "[") {
      let end = i + 1;
      if (pattern[end] === "^") end += 1;
      if (pattern[end] === "]") end += 1;
      while (end < pattern.length && pattern[end] !== "]") {
        if (pattern[end] === "\\") end += 1;
        end += 1;
      }
      const cls = pattern.slice(i, end + 1);
      const negated = cls.startsWith("[^");
      out.push({ token: cls, meaning: `${negated ? "Any character except" : "Any character in"} ${cls.slice(negated ? 2 : 1, -1) || "class"}` });
      i = end + 1;
      continue;
    }
    if (ch === "{") {
      const close = pattern.indexOf("}", i + 1);
      if (close > i) {
        const body = pattern.slice(i, close + 1);
        const [min, max] = body.slice(1, -1).split(",");
        const desc = max === undefined ? `Exactly ${min} times` : max === "" ? `${min} or more times` : `Between ${min} and ${max} times`;
        out.push({ token: body, meaning: desc });
        i = close + 1;
        continue;
      }
    }
    if (ch === "(") {
      if (pattern.startsWith("(?:", i)) {
        out.push({ token: "(?:", meaning: "Start non-capturing group" });
        i += 3;
      } else if (pattern.startsWith("(?=", i)) {
        out.push({ token: "(?=", meaning: "Positive lookahead" });
        i += 3;
      } else if (pattern.startsWith("(?!", i)) {
        out.push({ token: "(?!", meaning: "Negative lookahead" });
        i += 3;
      } else if (pattern.startsWith("(?<", i)) {
        const gt = pattern.indexOf(">", i + 3);
        const name = gt > i ? pattern.slice(i + 3, gt) : "named";
        out.push({ token: pattern.slice(i, gt > i ? gt + 1 : i + 3), meaning: `Start named capture group "${name}"` });
        i = gt > i ? gt + 1 : i + 3;
      } else {
        out.push({ token: "(", meaning: "Start capture group" });
        i += 1;
      }
      continue;
    }
    if (ch === ")") out.push({ token: ")", meaning: "End group" });
    else if (ch === "^") out.push({ token: "^", meaning: "Start of string (or line with m flag)" });
    else if (ch === "$") out.push({ token: "$", meaning: "End of string (or line with m flag)" });
    else if (ch === ".") out.push({ token: ".", meaning: "Any single character (except newline without s flag)" });
    else if (ch === "*") out.push({ token: "*", meaning: "Zero or more of previous token" });
    else if (ch === "+") out.push({ token: "+", meaning: "One or more of previous token" });
    else if (ch === "?") out.push({ token: "?", meaning: "Zero or one of previous (or make quantifier lazy)" });
    else if (ch === "|") out.push({ token: "|", meaning: "OR alternation" });
    else {
      let end = i + 1;
      while (end < pattern.length && !/^[\\[\](){}^$.*+?|]$/.test(pattern[end]!) && !/^[?*+{]/.test(pattern[end + 1] ?? "")) {
        end += 1;
      }
      const lit = pattern.slice(i, end);
      out.push({ token: lit, meaning: `Literal "${lit}"` });
      i = end;
      continue;
    }
    i += 1;
  }
  return out;
}

export function evaluateRegex(pattern: string, flags: readonly RegexFlag[], text: string, maxMatches = 250): RegexAnalysis {
  const tokens = explainRegexPattern(pattern);
  if (!pattern) {
    return { valid: true, matches: [], segments: [{ text, matched: false }], tokens, truncated: false };
  }
  const uniqueFlags = Array.from(new Set(flags)).join("");
  let regex: RegExp;
  try {
    regex = new RegExp(pattern, uniqueFlags);
  } catch (error) {
    return { valid: false, error: error instanceof Error ? error.message : "Invalid regular expression.", tokens };
  }

  const matches: RegexMatchEntry[] = [];
  let truncated = false;
  if (regex.global) {
    regex.lastIndex = 0;
    let guard = 0;
    while (guard < maxMatches + 5) {
      guard += 1;
      const m = regex.exec(text);
      if (!m) break;
      if (matches.length >= maxMatches) { truncated = true; break; }
      matches.push({
        index: m.index,
        end: m.index + m[0].length,
        text: m[0],
        groups: m.slice(1).map(g => g ?? null),
        namedGroups: Object.fromEntries(Object.entries(m.groups ?? {}).map(([name, value]) => [name, value ?? null])),
      });
      if (m[0].length === 0) {
        // Unicode RegExp matching must advance a full code point; splitting a
        // surrogate pair can move exec backwards to its prior match forever.
        const codePoint = text.codePointAt(m.index);
        regex.lastIndex = m.index + (regex.unicode && codePoint !== undefined && codePoint > 0xffff ? 2 : 1);
      }
    }
  } else {
    const m = regex.exec(text);
    if (m) {
      matches.push({
        index: m.index,
        end: m.index + m[0].length,
        text: m[0],
        groups: m.slice(1).map(g => g ?? null),
        namedGroups: Object.fromEntries(Object.entries(m.groups ?? {}).map(([name, value]) => [name, value ?? null])),
      });
    }
  }

  const segments: Array<{ text: string; matched: boolean; matchIndex?: number }> = [];
  let cursor = 0;
  matches.forEach((m, idx) => {
    if (m.index > cursor) segments.push({ text: text.slice(cursor, m.index), matched: false });
    if (m.end > m.index) segments.push({ text: text.slice(m.index, m.end), matched: true, matchIndex: idx });
    cursor = Math.max(cursor, m.end);
  });
  if (cursor < text.length) segments.push({ text: text.slice(cursor), matched: false });

  return { valid: true, matches, segments, tokens, truncated };
}
