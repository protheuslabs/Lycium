/**
 * Model-independent educational & STEM text normalization (`SVC-01C`).
 * Converts chemical formulas, ions, powers, scientific notation, units,
 * calculus/math symbols, and abbreviations into naturally spoken English.
 */

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const TEENS = ["ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const ORDINAL_ONES = ["zeroth", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth"];
const ORDINAL_TEENS = [
  "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth",
  "sixteenth", "seventeenth", "eighteenth", "nineteenth",
];
const ORDINAL_TENS = ["", "", "twentieth", "thirtieth", "fortieth", "fiftieth", "sixtieth", "seventieth", "eightieth", "ninetieth"];

const SUPERSCRIPT_MAP: Record<string, string> = {
  "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁺": "+", "⁻": "-",
};
const SUBSCRIPT_MAP: Record<string, string> = {
  "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4", "₅": "5", "₆": "6", "₇": "7", "₈": "8", "₉": "9",
};

function replaceUnicodeScripts(text: string): string {
  return text
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g, m => `^${Array.from(m).map(c => SUPERSCRIPT_MAP[c] ?? c).join("")}`)
    .replace(/[₀₁₂₃₄₅₆₇₈₉]+/g, m => `_${Array.from(m).map(c => SUBSCRIPT_MAP[c] ?? c).join("")}`);
}

export function integerToWords(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 99) return String(n);
  if (n < 10) return ONES[n]!;
  if (n < 20) return TEENS[n - 10]!;
  const ten = Math.floor(n / 10);
  const one = n % 10;
  return one === 0 ? TENS[ten]! : `${TENS[ten]}-${ONES[one]}`;
}

export function integerToOrdinal(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 99) return `${n}th`;
  if (n < 10) return ORDINAL_ONES[n]!;
  if (n < 20) return ORDINAL_TEENS[n - 10]!;
  const ten = Math.floor(n / 10);
  const one = n % 10;
  return one === 0 ? ORDINAL_TENS[ten]! : `${TENS[ten]}-${ORDINAL_ONES[one]}`;
}

function decimalToSpoken(raw: string): string {
  const [intPart, fracPart] = raw.split(".");
  const intVal = Number(intPart);
  const spokenInt = intVal <= 99 ? integerToWords(intVal) : intPart!;
  if (!fracPart) return spokenInt;
  const spokenFrac = fracPart.split("").map(d => ONES[Number(d)] ?? d).join(" ");
  return `${spokenInt} point ${spokenFrac}`;
}

const ABBREVIATIONS: Array<[RegExp, string]> = [
  [/\bDr\./g, "Doctor"],
  [/\bProf\./g, "Professor"],
  [/\be\.g\./gi, "for example"],
  [/\bi\.e\./gi, "that is"],
  [/\bvs\./gi, "versus"],
  [/\betc\./gi, "et cetera"],
  [/\bmol\/L\b/g, "moles per liter"],
  [/\bkm\/h\b/g, "kilometers per hour"],
  [/\bm\/s\b/g, "meters per second"],
];

export function normalizeEducationalText(raw: string): string {
  let text = replaceUnicodeScripts(raw.replace(/\r\n?/g, " ").trim());

  // Integrals: ∫_0^1 x dx -> the integral from zero to one of x, d x
  text = text.replace(/∫_(\d+)\^(\d+)\s+([A-Za-z0-9]+)\s+d([A-Za-z])/g, (_, lo: string, hi: string, expr: string, v: string) =>
    `the integral from ${integerToWords(Number(lo))} to ${integerToWords(Number(hi))} of ${expr}, d ${v}`,
  );

  // Scientific notation: 6.022 × 10^23 or 6.022 x 10^23
  text = text.replace(/(\d+(?:\.\d+)?)\s*[×x*]\s*10\^(-?\d+)/g, (_, coeff: string, exp: string) => {
    const expNum = Number(exp);
    const spokenExp = expNum < 0 ? `negative ${integerToOrdinal(Math.abs(expNum))}` : integerToOrdinal(expNum);
    return `${decimalToSpoken(coeff)} times ten to the ${spokenExp} power`;
  });

  // Ions: Na^+ -> N A positive, Ca^2+ -> C A two positive, Cl^- -> C L negative
  text = text.replace(/\b([A-Z][a-z]?)\^(\d*)([+-])/g, (_, el: string, mag: string, sign: string) => {
    const letters = el.length === 2 ? `${el[0]} ${el[1]!.toUpperCase()}` : el;
    const charge = sign === "+" ? "positive" : "negative";
    return mag ? `${letters} ${integerToWords(Number(mag))} ${charge}` : `${letters} ${charge}`;
  });

  // Chemical formulas with subscripted counts: H_2SO_4 -> H two S O four, H2O -> H two O
  text = text.replace(/\b((?:[A-Z][a-z]?(?:_\d+|\d+)?){2,})\b/g, formula => {
    const tokens = formula.match(/[A-Z][a-z]?|_\d+|\d+/g) ?? [formula];
    return tokens
      .map(tok => {
        if (tok.startsWith("_")) return integerToWords(Number(tok.slice(1)));
        if (/^\d+$/.test(tok)) return integerToWords(Number(tok));
        return tok;
      })
      .join(" ");
  });

  // Temperatures & units
  text = text.replace(/(\d+(?:\.\d+)?)\s*°C\b/g, (_, n: string) => `${decimalToSpoken(n)} degrees Celsius`);
  text = text.replace(/(\d+(?:\.\d+)?)\s*°F\b/g, (_, n: string) => `${decimalToSpoken(n)} degrees Fahrenheit`);
  text = text.replace(/(\d+(?:\.\d+)?)\s*%/g, (_, n: string) => `${decimalToSpoken(n)} percent`);

  // Powers: x^2 -> x squared, y^3 -> y cubed, 10^5 -> ten to the fifth power
  text = text.replace(/\b([A-Za-z0-9]+)\^(\d+)\b/g, (_, base: string, exp: string) => {
    const e = Number(exp);
    const spokenBase = /^\d+$/.test(base) && Number(base) <= 99 ? integerToWords(Number(base)) : base;
    if (e === 2) return `${spokenBase} squared`;
    if (e === 3) return `${spokenBase} cubed`;
    return `${spokenBase} to the ${integerToOrdinal(e)} power`;
  });

  for (const [pattern, replacement] of ABBREVIATIONS) {
    text = text.replace(pattern, replacement);
  }

  // Common math operators
  text = text
    .replace(/\s*≈\s*/g, " is approximately equal to ")
    .replace(/\s*≠\s*/g, " is not equal to ")
    .replace(/\s*≤\s*/g, " is less than or equal to ")
    .replace(/\s*≥\s*/g, " is greater than or equal to ")
    .replace(/\s*±\s*/g, " plus or minus ")
    .replace(/\s*=\s*/g, " equals ")
    .replace(/\s*\+\s*/g, " plus ");

  return text.replace(/\s+/g, " ").trim();
}
