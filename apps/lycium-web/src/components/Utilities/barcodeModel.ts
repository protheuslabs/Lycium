/** Code 39 uses narrow/wide bar-space patterns and '*' start/stop sentinels. */
const CODE39: Record<string, string> = {
  "0":"nnnwwnwnn", "1":"wnnwnnnnw", "2":"nnwwnnnnw", "3":"wnwwnnnnn", "4":"nnnwwnnnw", "5":"wnnwwnnnn", "6":"nnwwwnnnn", "7":"nnnwnnwnw", "8":"wnnwnnwnn", "9":"nnwwnnwnn",
  A:"wnnnnwnnw", B:"nnwnnwnnw", C:"wnwnnwnnn", D:"nnnnwwnnw", E:"wnnnwwnnn", F:"nnwnwwnnn", G:"nnnnnwwnw", H:"wnnnnwwnnn", I:"nnwnnwwnnn", J:"nnnnwwwnn",
  K:"wnnnnnnww", L:"nnwnnnnww", M:"wnwnnnnwn", N:"nnnnwnnww", O:"wnnnwnnwn", P:"nnwnwnnwn", Q:"nnnnnnwww", R:"wnnnnnwwn", S:"nnwnnnwwn", T:"nnnnwnwwn",
  U:"wwnnnnnnw", V:"nwwnnnnnw", W:"wwwnnnnnn", X:"nwnnwnnnw", Y:"wwnnwnnnn", Z:"nwwnwnnnn", "-":"nwnnnnwnw", ".":"wwnnnnwnn", " ":"nwwnnnwnn", "$":"nwnwnwnnn", "/":"nwnwnnnwn", "+":"nwnnnwnwn", "%":"nnnwnwnwn", "*":"nwnnwnwnn",
};

export function encodeCode39(input: string, narrow = 2, wide = 5, interCharacterGap = 1, includeChecksum = false): Array<{ x: number; width: number; bar: boolean }> {
  const value = input.trim().toUpperCase();
  if (!value || value.length > 40) throw new Error("Enter 1–40 characters for a Code 39 barcode.");
  if (!Number.isFinite(narrow) || !Number.isFinite(wide) || narrow <= 0 || wide < narrow * 2 || wide > narrow * 4) throw new Error("Wide elements must be 2–4 times the narrow width.");
  if (!Number.isFinite(interCharacterGap) || interCharacterGap < 0) throw new Error("Character gap must be zero or greater.");
  if ([...value].some(char => !CODE39[char] || char === "*")) throw new Error("Code 39 supports A–Z, 0–9, space, and - . $ / + % only.");
  const symbols = `*${value}${includeChecksum ? code39Checksum(value) : ""}*`;
  const elements: Array<{ x: number; width: number; bar: boolean }> = [];
  let x = 0;
  for (let symbolIndex = 0; symbolIndex < symbols.length; symbolIndex += 1) {
    const pattern = CODE39[symbols[symbolIndex]!]!;
    for (let i = 0; i < pattern.length; i += 1) {
      const width = pattern[i] === "w" ? wide : narrow;
      elements.push({ x, width, bar: i % 2 === 0 }); x += width;
    }
    if (symbolIndex < symbols.length - 1) { elements.push({ x, width: interCharacterGap, bar: false }); x += interCharacterGap; }
  }
  return elements;
}

/** Optional Code 39 modulo-43 check character (not part of the displayed input). */
export function code39Checksum(input: string): string {
  const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%";
  const value = input.trim().toUpperCase();
  if (!value || [...value].some(char => !alphabet.includes(char))) throw new Error("Invalid Code 39 data.");
  return alphabet[[...value].reduce((sum, char) => sum + alphabet.indexOf(char), 0) % 43]!;
}
