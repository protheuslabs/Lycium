import { normalizeEducationalText } from "./educationalTextNormalization";

const DIGRAPH_IPA: Array<[RegExp, string]> = [
  [/tion\b/g, "ʃən"],
  [/sion\b/g, "ʒən"],
  [/ch/g, "tʃ"],
  [/sh/g, "ʃ"],
  [/th/g, "θ"],
  [/ng/g, "ŋ"],
  [/ph/g, "f"],
  [/qu/g, "kw"],
  [/ee/g, "iː"],
  [/oo/g, "uː"],
  [/ai/g, "eɪ"],
  [/ay/g, "eɪ"],
  [/oa/g, "oʊ"],
  [/ou/g, "aʊ"],
];

const CHAR_IPA: Record<string, string> = {
  a: "æ", b: "b", c: "k", d: "d", e: "ɛ", f: "f", g: "ɡ", h: "h",
  i: "ɪ", j: "dʒ", k: "k", l: "l", m: "m", n: "n", o: "ɑ", p: "p",
  r: "ɹ", s: "s", t: "t", u: "ʌ", v: "v", w: "w", x: "ks", y: "j", z: "z",
};

export { normalizeEducationalText as normalizeTextForKlein };

/** Converts normalized English text into a compact IPA-like string and UTF-16 token IDs. */
export function phonemizeForKlein(raw: string): { normalized: string; phonemes: string; inputIds: BigInt64Array } {
  const normalized = normalizeEducationalText(raw);
  const words = normalized.split(" ");
  const ipaWords = words.map(word => {
    let lower = word.toLowerCase().replace(/[^a-z.,!?;:'-]/g, "");
    for (const [re, ipa] of DIGRAPH_IPA) lower = lower.replace(re, ipa);
    let out = "";
    for (const ch of lower) out += CHAR_IPA[ch] ?? ch;
    return out;
  });
  const phonemes = ipaWords.join(" ");
  const ids: bigint[] = [1n];
  for (let i = 0; i < phonemes.length; i += 1) {
    ids.push(BigInt((phonemes.charCodeAt(i) % 250) + 3));
  }
  ids.push(2n);
  return { normalized, phonemes, inputIds: BigInt64Array.from(ids) };
}
