export type Fraction = { numerator: bigint; denominator: bigint };

function gcd(a: bigint, b: bigint): bigint {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) [a, b] = [b, a % b];
  return a || 1n;
}

export function simplifyFraction(numerator: bigint, denominator: bigint): Fraction {
  if (denominator === 0n) throw new Error("The denominator cannot be zero.");
  const sign = denominator < 0n ? -1n : 1n;
  const divisor = gcd(numerator, denominator);
  return { numerator: numerator / divisor * sign, denominator: denominator / divisor * sign };
}

export function parseFraction(input: string): Fraction {
  const value = input.trim().replace(/−/g, "-").replace(/[⁄∕]/g, "/")
    .replace(/^(?<sign>[+-]?)(?<whole>\d*)\s*(?<glyph>[¼½¾⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])$/, (raw, sign: string, whole: string, glyph: string) => {
      const normalized = glyph.normalize("NFKC").replace("⁄", "/");
      return normalized === glyph ? raw : sign + (whole ? whole + " " : "") + normalized;
    });
  if (!value || value.length > 80) throw new Error("Enter an integer, finite decimal, fraction, or mixed number.");
  const mixed = value.match(/^([+-]?)\s*(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  const fraction = value.match(/^([+-]?\d+)\s*\/\s*([+-]?\d+)$/);
  const integer = value.match(/^[+-]?\d+$/);
  if (mixed) {
    const sign = mixed[1] === "-" ? -1n : 1n;
    const whole = BigInt(mixed[2]!);
    const part = BigInt(mixed[3]!);
    const denominator = BigInt(mixed[4]!);
    if (part >= denominator) throw new Error("The fractional part of a mixed number must be less than one.");
    return simplifyFraction(sign * (whole * denominator + part), denominator);
  }
  if (fraction) return simplifyFraction(BigInt(fraction[1]!), BigInt(fraction[2]!));
  if (integer || /^[+-]?\d+\.$/.test(value)) return simplifyFraction(BigInt(value.replace(/\.$/, "")), 1n);
  const decimal = /^([+-]?)(\d*)\.(\d+)$/.exec(value);
  if (decimal) {
    const [, sign, whole, places] = decimal;
    return simplifyFraction(BigInt(`${sign}${whole}${places}`), 10n ** BigInt(places!.length));
  }
  // The parenthesized digits repeat indefinitely, e.g. 1.2(34).
  const recurring = /^([+-]?)(\d*)\.(\d*)\((\d+)\)$/.exec(value);
  if (recurring) {
    const [, sign, whole, nonRepeating, repeating] = recurring;
    const prefix = BigInt(whole! + nonRepeating! || "0");
    const full = BigInt(whole! + nonRepeating! + repeating!);
    const denominator = 10n ** BigInt(nonRepeating!.length) * (10n ** BigInt(repeating!.length) - 1n);
    return simplifyFraction((sign === "-" ? -1n : 1n) * (full - prefix), denominator);
  }
  throw new Error("Enter an integer, decimal (including repeating decimals), fraction, or mixed number.");
}

export function fractionOperation(leftInput: string, rightInput: string, operation: "+" | "−" | "×" | "÷") {
  const left = parseFraction(leftInput), right = parseFraction(rightInput);
  if (operation === "÷" && right.numerator === 0n) throw new Error("Cannot divide by zero.");
  const numerator = operation === "+" ? left.numerator * right.denominator + right.numerator * left.denominator
    : operation === "−" ? left.numerator * right.denominator - right.numerator * left.denominator
    : operation === "×" ? left.numerator * right.numerator : left.numerator * right.denominator;
  const denominator = operation === "×" ? left.denominator * right.denominator
    : operation === "÷" ? left.denominator * right.numerator : left.denominator * right.denominator;
  return simplifyFraction(numerator, denominator);
}

export function formatFraction(value: Fraction) {
  const { numerator, denominator } = simplifyFraction(value.numerator, value.denominator);
  const sign = numerator < 0n ? "−" : "";
  const absolute = numerator < 0n ? -numerator : numerator;
  const whole = absolute / denominator, remainder = absolute % denominator;
  if (remainder === 0n) return `${sign}${whole}`;
  if (whole === 0n) return `${sign}${remainder}/${denominator}`;
  return `${sign}${whole} ${remainder}/${denominator}`;
}

export function fractionDecimal(value: Fraction) {
  const decimal = Number(value.numerator) / Number(value.denominator);
  return Number.isFinite(decimal) ? decimal.toPrecision(10).replace(/(?:\.0+|(?:(\.\d*?)0+))(e|$)/, "$1$2") : "Outside decimal range";
}

/** Compare the displayed (rounded) decimal as an exact rational, not a float. */
export function fractionDecimalIsExact(value: Fraction) {
  const decimal = fractionDecimal(value);
  const match = /^([+-]?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(decimal);
  if (!match) return false;
  const [, sign, whole, places = "", exponent = "0"] = match;
  const power = Number(exponent) - places.length;
  const digits = BigInt(sign! + whole + places);
  const numerator = power >= 0 ? digits * 10n ** BigInt(power) : digits;
  const denominator = power < 0 ? 10n ** BigInt(-power) : 1n;
  return numerator * value.denominator === value.numerator * denominator;
}

function finite(value: number, label: string) {
  if (!Number.isFinite(value)) throw new Error(`${label} must be a finite number.`);
}

export function percentageOf(value: number, percentage: number) {
  finite(value, "Value"); finite(percentage, "Percentage");
  const product = value * percentage;
  const result = Number.isFinite(product) ? product / 100 : (value / 100) * percentage;
  finite(result, "Result");
  return result;
}

export function percentageChange(from: number, to: number) {
  finite(from, "Starting value"); finite(to, "Ending value");
  if (from === 0) throw new Error("Percentage change is undefined when the starting value is zero.");
  const result = (to - from) / Math.abs(from) * 100;
  finite(result, "Percentage change");
  return result;
}

export function reversePercentage(part: number, percentage: number) {
  finite(part, "Part"); finite(percentage, "Percentage");
  if (percentage === 0) throw new Error(part === 0
    ? "Zero is 0% of any value; there is no unique original value."
    : "A zero percent rate cannot produce a nonzero part.");
  const scaled = part * 100;
  const result = Number.isFinite(scaled) ? scaled / percentage : (part / percentage) * 100;
  finite(result, "Original value");
  return result;
}

export function convertScientificNotation(input: string) {
  const source = input.trim().replace(/−/g, "-");
  const superscripts = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  const rendered = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*[×x*]\s*10(?:\s*\^\s*([+-]?\d+)|([⁻⁺]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+))$/i.exec(source);
  const exponentInput = rendered?.[2] ?? rendered?.[3]?.replace(/[⁻⁺⁰¹²³⁴⁵⁶⁷⁸⁹]/g, digit =>
    digit === "⁻" ? "-" : digit === "⁺" ? "+" : String(superscripts.indexOf(digit)));
  const literal = rendered ? `${rendered[1]}e${exponentInput}` : source;
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(literal)) throw new Error("Enter a decimal or scientific number.");
  const value = Number(literal);
  if (!Number.isFinite(value) || (value === 0 && /[1-9]/.test(literal.split(/e/i, 1)[0]!))) throw new Error("The number is outside the supported numeric range.");
  if (value === 0) return { standard: "0", scientific: "0 × 10⁰", engineering: "0 × 10⁰", coefficient: "0", exponent: 0 };
  const [mantissa, exponentText] = value.toExponential(9).split("e");
  const exponent = Number(exponentText);
  const coefficient = String(Number(mantissa));
  const engineeringExponent = Math.floor(exponent / 3) * 3;
  const engineeringMantissa = Number(mantissa) * 10 ** (exponent - engineeringExponent);
  return {
    standard: value.toLocaleString("en-US", { useGrouping: false, maximumSignificantDigits: 10 }),
    scientific: `${coefficient} × 10${toSuperscript(exponent)}`,
    engineering: `${Number(engineeringMantissa.toPrecision(10))} × 10${toSuperscript(engineeringExponent)}`,
    coefficient,
    exponent,
  };
}

function toSuperscript(value: number) {
  return String(value).replace(/-/g, "⁻").replace(/\d/g, digit => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(digit)]!);
}

export type SignificantDigitKind = "significant" | "nonsignificant" | "ambiguous" | "punctuation";

export interface SignificantDigitToken {
  char: string;
  kind: SignificantDigitKind;
}

export interface SignificantFiguresAnalysis {
  count: number;
  ambiguousTrailingZeros: boolean;
  tokens: SignificantDigitToken[];
}

/** Normalize valid thousands separators consistently for digit analysis and arithmetic. */
export function normalizeSignificantLiteral(input: string): string {
  const value = input.trim().replace(/−/g, "-");
  if (value.includes(",") && !/^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d*)?(?:e[+-]?\d+)?$/i.test(value)) {
    throw new Error("Use commas only as thousands separators, e.g. 1,234.50.");
  }
  return value.replace(/,/g, "");
}

export function analyzeSignificantFigures(input: string): SignificantFiguresAnalysis {
  const value = normalizeSignificantLiteral(input);
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value)) {
    throw new Error("Enter a number, optionally using scientific notation.");
  }
  const eIndex = value.search(/e/i);
  const mantissaPart = eIndex >= 0 ? value.slice(0, eIndex) : value;
  const exponentPart = eIndex >= 0 ? value.slice(eIndex) : "";
  const hasDecimal = mantissaPart.includes(".");
  const tokens: SignificantDigitToken[] = [];
  const digitPositions: number[] = [];

  for (let i = 0; i < mantissaPart.length; i += 1) {
    const char = mantissaPart[i]!;
    if (/\d/.test(char)) {
      digitPositions.push(tokens.length);
      tokens.push({ char, kind: "nonsignificant" });
    } else {
      tokens.push({ char, kind: "punctuation" });
    }
  }

  const firstNonzeroIdx = digitPositions.findIndex(pos => tokens[pos]!.char !== "0");
  let count = 0;
  let ambiguousTrailingZeros = false;

  if (firstNonzeroIdx < 0) {
    if (hasDecimal) {
      const dotPos = tokens.findIndex(token => token.char === ".");
      const afterDot = digitPositions.filter(pos => pos > dotPos);
      afterDot.forEach(pos => { tokens[pos]!.kind = "significant"; });
      count = Math.max(1, afterDot.length);
      if (afterDot.length === 0 && digitPositions.length > 0) {
        tokens[digitPositions[digitPositions.length - 1]!]!.kind = "significant";
      }
    } else {
      if (digitPositions.length > 0) tokens[digitPositions[digitPositions.length - 1]!]!.kind = "significant";
      count = 1;
    }
  } else if (hasDecimal) {
    for (let i = firstNonzeroIdx; i < digitPositions.length; i += 1) {
      tokens[digitPositions[i]!]!.kind = "significant";
    }
    count = digitPositions.length - firstNonzeroIdx;
  } else {
    let lastNonzeroIdx = firstNonzeroIdx;
    for (let i = firstNonzeroIdx; i < digitPositions.length; i += 1) {
      if (tokens[digitPositions[i]!]!.char !== "0") lastNonzeroIdx = i;
    }
    for (let i = firstNonzeroIdx; i <= lastNonzeroIdx; i += 1) {
      tokens[digitPositions[i]!]!.kind = "significant";
    }
    for (let i = lastNonzeroIdx + 1; i < digitPositions.length; i += 1) {
      tokens[digitPositions[i]!]!.kind = "ambiguous";
      ambiguousTrailingZeros = true;
    }
    count = lastNonzeroIdx - firstNonzeroIdx + 1;
  }

  for (const char of exponentPart) {
    tokens.push({ char, kind: "punctuation" });
  }
  return { count, ambiguousTrailingZeros, tokens };
}

export function countSignificantFigures(input: string) {
  return analyzeSignificantFigures(input).count;
}

export function roundSignificantFigures(input: number, figures: number) {
  finite(input, "Value");
  if (!Number.isInteger(figures) || figures < 1 || figures > 15) throw new Error("Use between 1 and 15 significant figures.");
  if (input === 0) return (0).toPrecision(figures);
  return input.toPrecision(figures);
}

export function significantFigureOperation(a: number, b: number, operation: "+" | "−" | "×" | "÷", aText: string, bText: string) {
  finite(a, "First value"); finite(b, "Second value");
  if (operation === "÷" && b === 0) throw new Error("Cannot divide by zero.");
  const raw = operation === "+" ? a + b : operation === "−" ? a - b : operation === "×" ? a * b : a / b;
  finite(raw, "Result");
  if (operation === "×" || operation === "÷") return roundSignificantFigures(raw, Math.min(countSignificantFigures(aText), countSignificantFigures(bText)));
  const places = Math.min(decimalPlaces(aText), decimalPlaces(bText));
  if (places > 100 || places < -100) throw new Error("Input precision is outside the supported range.");
  const rounded = Number(raw.toFixed(Math.max(0, places)));
  if (places >= 0) return rounded.toFixed(places);
  const placeValue = 10 ** -places;
  const result = Math.sign(raw) * Math.round(Math.abs(raw) / placeValue) * placeValue;
  finite(result, "Rounded result");
  return String(result);
}

function decimalPlaces(input: string) {
  const [mantissa, exponent = "0"] = normalizeSignificantLiteral(input).toLowerCase().split("e");
  return (mantissa!.split(".")[1]?.length ?? 0) - Number(exponent);
}

export type QuadraticSolution = {
  discriminant: number;
  kind: "two-real" | "repeated" | "complex" | "linear" | "none" | "all";
  roots: Array<{ real: number; imaginary: number }>;
};

export function solveQuadratic(a: number, b: number, c: number): QuadraticSolution {
  finite(a, "Coefficient a"); finite(b, "Coefficient b"); finite(c, "Coefficient c");
  if (a === 0) {
    if (b !== 0) {
      const real = -c / b;
      if (!Number.isFinite(real)) throw new Error("The root is outside the supported numeric range.");
      return { discriminant: Number.NaN, kind: "linear", roots: [{ real: Object.is(real, -0) ? 0 : real, imaginary: 0 }] };
    }
    return { discriminant: Number.NaN, kind: c === 0 ? "all" : "none", roots: [] };
  }
  const discriminant = b * b - 4 * a * c;
  finite(discriminant, "Discriminant");
  if (discriminant < 0) {
    const rawReal = -b / (2 * a), real = Object.is(rawReal, -0) ? 0 : rawReal, imaginary = Math.sqrt(-discriminant) / (2 * a);
    if (!Number.isFinite(real) || !Number.isFinite(imaginary)) throw new Error("The roots are outside the supported numeric range.");
    return { discriminant, kind: "complex", roots: [{ real, imaginary }, { real, imaginary: -imaginary }] };
  }
  if (discriminant === 0) {
    const real = -b / (2 * a);
    if (!Number.isFinite(real)) throw new Error("The root is outside the supported numeric range.");
    return { discriminant, kind: "repeated", roots: [{ real: Object.is(real, -0) ? 0 : real, imaginary: 0 }] };
  }
  const root = Math.sqrt(discriminant);
  const q = -0.5 * (b + Math.sign(b || 1) * root);
  const roots = [q / a, c / q].map(real => ({ real, imaginary: 0 })).sort((left, right) => left.real - right.real);
  if (roots.some(item => !Number.isFinite(item.real))) throw new Error("The roots are outside the supported numeric range.");
  return { discriminant, kind: "two-real", roots: roots.map(item => ({ ...item, real: Object.is(item.real, -0) ? 0 : item.real })) };
}

/** A vertex-centered preview that includes the real intercepts when available. */
export function quadraticPreview(a: number, b: number, c: number) {
  const solution = solveQuadratic(a, b, c);
  if (a === 0) return null;
  const vertexX = -(b / 2) / a;
  const vertexY = c + (b / 2) * vertexX;
  const rootDistance = Math.max(...solution.roots.map(root =>
    Math.hypot(root.real - vertexX, root.imaginary)));
  const radius = Math.max(1, rootDistance * 1.25, Math.abs(vertexX) * Number.EPSILON * 32);
  const minX = vertexX - radius, maxX = vertexX + radius;
  const points = Array.from({ length: 25 }, (_, index) => {
    const offset = radius * (index / 12 - 1);
    return a * offset * offset + vertexY;
  });
  if (![vertexX, vertexY, minX, maxX, ...points].every(Number.isFinite) ||
      !Number.isFinite(maxX - minX) || !Number.isFinite(Math.max(...points) - Math.min(0, ...points))) return null;
  return { vertexX, vertexY, minX, maxX, points };
}
