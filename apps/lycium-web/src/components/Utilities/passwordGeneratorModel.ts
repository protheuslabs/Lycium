export type PasswordMode = "password" | "passphrase" | "pin";

export type PasswordOptions = {
  mode: PasswordMode;
  length: number; // characters for password/pin, words for passphrase
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
  requireEachSet: boolean;
  separator: "-" | "_" | "." | " ";
  capitalize: boolean;
};

export const DEFAULT_PASSWORD_OPTIONS: PasswordOptions = {
  mode: "password",
  length: 20,
  uppercase: true,
  lowercase: true,
  numbers: true,
  symbols: true,
  excludeAmbiguous: false,
  requireEachSet: true,
  separator: "-",
  capitalize: true,
};

const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const LOWER = "abcdefghijklmnopqrstuvwxyz";
const DIGITS = "0123456789";
const SYMBOLS = "!@#$%^&*()-_=+[]{};:,.<>?";
const AMBIGUOUS = new Set(["0", "O", "1", "l", "I"]);

const PASSPHRASE_WORDS = [
  "amber", "anchor", "apple", "apron", "atlas", "autumn", "badge", "bamboo", "beacon", "berry",
  "birch", "bison", "bloom", "breeze", "bridge", "brook", "cabin", "cactus", "candle", "canyon",
  "cedar", "chalk", "cider", "cliff", "cloud", "clover", "cobalt", "comet", "copper", "coral",
  "crane", "creek", "crest", "crown", "daisy", "delta", "drift", "eagle", "ember", "falcon",
  "fern", "fjord", "flame", "flint", "flora", "forest", "fossil", "frost", "garden", "garnet",
  "glacier", "globe", "granite", "grove", "harbor", "hazel", "heron", "horizon", "island", "ivory",
  "jasper", "juniper", "kettle", "kestrel", "lantern", "larch", "laurel", "lemon", "lichen", "linden",
  "lotus", "lunar", "maple", "marble", "meadow", "meteor", "mineral", "mist", "monarch", "moss",
  "nectar", "nimbus", "noble", "nutmeg", "oak", "oasis", "obsidian", "olive", "onyx", "opal",
  "orchid", "oriole", "osprey", "otter", "pebble", "pelican", "pepper", "petal", "pine", "planet",
  "plume", "pollen", "poplar", "prairie", "prism", "quartz", "quill", "rain", "raven", "redwood",
  "reef", "ridge", "ripple", "river", "robin", "saffron", "sage", "salmon", "sand", "sapphire",
  "sequoia", "shadow", "shell", "sierra", "silver", "sky", "slate", "snow", "solar", "sparrow",
  "spruce", "star", "stone", "stream", "summit", "sun", "thistle", "thunder", "timber", "topaz",
  "trail", "tundra", "valley", "velvet", "vernal", "violet", "walnut", "wave", "willow", "zephyr",
];

/**
 * Unbiased cryptographically secure random integer in [0, max).
 */
export function secureRandomInt(max: number): number {
  if (max <= 0 || !Number.isInteger(max)) throw new Error("max must be a positive integer");
  const limit = Math.floor(0xffffffff / max) * max;
  const buf = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(buf);
    const val = buf[0]!;
    if (val < limit) return val % max;
  }
}

export function buildCharacterPool(opts: PasswordOptions): string {
  let pool = "";
  if (opts.uppercase) pool += UPPER;
  if (opts.lowercase) pool += LOWER;
  if (opts.numbers) pool += DIGITS;
  if (opts.symbols) pool += SYMBOLS;
  if (opts.excludeAmbiguous) {
    pool = [...pool].filter((ch) => !AMBIGUOUS.has(ch)).join("");
  }
  return pool;
}

export function generateSecret(opts: PasswordOptions): string {
  if (opts.mode === "pin") {
    const len = Math.max(4, Math.min(12, Math.floor(opts.length)));
    return Array.from({ length: len }, () => DIGITS[secureRandomInt(DIGITS.length)]).join("");
  }

  if (opts.mode === "passphrase") {
    const wordsCount = Math.max(3, Math.min(12, Math.floor(opts.length)));
    const words = Array.from({ length: wordsCount }, () => {
      const w = PASSPHRASE_WORDS[secureRandomInt(PASSPHRASE_WORDS.length)]!;
      return opts.capitalize ? w[0]!.toUpperCase() + w.slice(1) : w;
    });
    return words.join(opts.separator);
  }

  const pool = buildCharacterPool(opts);
  if (!pool) throw new Error("Select at least one character set.");
  const len = Math.max(4, Math.min(128, Math.floor(opts.length)));
  if (!opts.requireEachSet) {
    return Array.from({ length: len }, () => pool[secureRandomInt(pool.length)]).join("");
  }
  const groups = [
    opts.uppercase ? UPPER : "",
    opts.lowercase ? LOWER : "",
    opts.numbers ? DIGITS : "",
    opts.symbols ? SYMBOLS : "",
  ].map(group => opts.excludeAmbiguous ? [...group].filter(char => !AMBIGUOUS.has(char)).join("") : group).filter(Boolean);
  if (len < groups.length) throw new Error("Password length must be at least the number of selected character sets.");
  for (;;) {
    const generated = Array.from({ length: len }, () => pool[secureRandomInt(pool.length)]!).join("");
    if (groups.every(group => [...generated].some(char => group.includes(char)))) return generated;
  }
}

export function generateSecretBatch(opts: PasswordOptions, count: number): string[] {
  if (!Number.isInteger(count) || count < 1 || count > 20) throw new Error("Choose between 1 and 20 secrets.");
  return Array.from({ length: count }, () => generateSecret(opts));
}

export function generateSecretBatch(opts: PasswordOptions, count: number): string[] {
  if (!Number.isInteger(count) || count < 1 || count > 20) throw new Error("Choose between 1 and 20 secrets.");
  return Array.from({ length: count }, () => generateSecret(opts));
}

export function generateSecretBatch(opts: PasswordOptions, count: number): string[] {
  if (!Number.isInteger(count) || count < 1 || count > 20) throw new Error("Choose between 1 and 20 secrets.");
  return Array.from({ length: count }, () => generateSecret(opts));
}

export function estimateEntropyBits(opts: PasswordOptions): number {
  if (opts.mode === "pin") {
    const len = Math.max(4, Math.min(12, Math.floor(opts.length)));
    return Math.round(len * Math.log2(10));
  }
  if (opts.mode === "passphrase") {
    const wordsCount = Math.max(3, Math.min(12, Math.floor(opts.length)));
    return Math.round(wordsCount * Math.log2(PASSPHRASE_WORDS.length));
  }
  const pool = buildCharacterPool(opts);
  if (!pool) return 0;
  const len = Math.max(4, Math.min(128, Math.floor(opts.length)));
  const unconstrained = len * Math.log2(pool.length);
  if (!opts.requireEachSet) return Math.round(unconstrained);
  const groups = [
    opts.uppercase ? UPPER : "",
    opts.lowercase ? LOWER : "",
    opts.numbers ? DIGITS : "",
    opts.symbols ? SYMBOLS : "",
  ].map(group => opts.excludeAmbiguous ? [...group].filter(char => !AMBIGUOUS.has(char)).join("") : group).filter(Boolean);
  const validProbability = Array.from({ length: 1 << groups.length }, (_, mask) => {
    let avoidedCharacters = 0;
    let subsetSize = 0;
    groups.forEach((group, index) => {
      if (mask & (1 << index)) {
        avoidedCharacters += group.length;
        subsetSize += 1;
      }
    });
    const probability = ((pool.length - avoidedCharacters) / pool.length) ** len;
    return subsetSize % 2 === 0 ? probability : -probability;
  }).reduce((sum, value) => sum + value, 0);
  return Math.round(unconstrained + Math.log2(validProbability));
}

export function strengthLabel(bits: number): { label: string; color: string; segments: number } {
  if (bits >= 100) return { label: "Very strong", color: "#16a34a", segments: 5 };
  if (bits >= 70) return { label: "Strong", color: "#22c55e", segments: 4 };
  if (bits >= 50) return { label: "Fair", color: "#eab308", segments: 3 };
  if (bits >= 30) return { label: "Weak", color: "#f97316", segments: 2 };
  return { label: "Very weak", color: "#ef4444", segments: 1 };
}
