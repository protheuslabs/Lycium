export type ClarityFlagKind = "passive" | "filler";

export type ClaritySpan = {
  text: string;
  kind?: ClarityFlagKind;
  note?: string;
};

export type WritingClarityReport = {
  wordCount: number;
  sentenceCount: number;
  syllableCount: number;
  avgSentenceLength: number;
  fleschReadingEase: number;
  fleschKincaidGrade: number;
  passiveCount: number;
  fillerCount: number;
  longSentenceCount: number;
  longSentences: Array<{ preview: string; words: number }>;
  repeatedWords: Array<{ word: string; count: number }>;
  spans: ClaritySpan[];
};

const PASSIVE_IRREGULARS = [
  "written", "given", "taken", "seen", "made", "done", "known", "shown", "found", "built",
  "sent", "told", "kept", "brought", "held", "thought", "taught", "chosen", "spoken", "broken",
  "driven", "eaten", "fallen", "forgotten", "hidden", "proven", "stolen", "thrown", "worn",
].join("|");

const PASSIVE_RE = new RegExp(
  `\\b(?:am|is|are|was|were|be|been|being)\\s+(?:[a-z]+ly\\s+)?(?:[a-z]{2,}ed|${PASSIVE_IRREGULARS})\\b`,
  "gi",
);

const FILLER_RE = /\b(?:basically|actually|really|very|quite|just|literally|sort of|kind of|in order to|due to the fact that|a lot of)\b/gi;

const STOP_WORDS = new Set([
  "that", "this", "with", "from", "they", "have", "were", "been", "their", "which", "about",
  "would", "there", "could", "other", "these", "because", "should", "where", "while", "being",
  "also", "into", "more", "than", "some", "when", "what", "will", "them", "then", "only",
]);

export function countWordSyllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!clean) return 0;
  if (clean.length <= 3) return 1;
  const trimmed = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  const groups = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

export function analyzeWritingClarity(text: string): WritingClarityReport {
  const normalized = text.replace(/\r\n?/g, "\n");
  const words = normalized.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) ?? [];
  const wordCount = words.length;
  const rawSentences = normalized
    .split(/(?<=[.!?])\s+|\n+/)
    .map(s => s.trim())
    .filter(s => /[A-Za-z0-9]/.test(s));
  const sentenceCount = Math.max(wordCount ? 1 : 0, rawSentences.length);
  const syllableCount = words.reduce((sum, w) => sum + countWordSyllables(w), 0);

  const avgSentenceLength = sentenceCount ? wordCount / sentenceCount : 0;
  const syllablesPerWord = wordCount ? syllableCount / wordCount : 0;
  const fleschReadingEase = wordCount
    ? Math.max(0, Math.min(100, 206.835 - 1.015 * avgSentenceLength - 84.6 * syllablesPerWord))
    : 0;
  const fleschKincaidGrade = wordCount
    ? Math.max(0, 0.39 * avgSentenceLength + 11.8 * syllablesPerWord - 15.59)
    : 0;

  const longSentences = rawSentences
    .map(s => ({ preview: s.length > 90 ? `${s.slice(0, 87)}…` : s, words: (s.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) ?? []).length }))
    .filter(item => item.words >= 28);

  const freq = new Map<string, number>();
  for (const raw of words) {
    const lower = raw.toLowerCase().replace(/[^a-z]/g, "");
    if (lower.length >= 4 && !STOP_WORDS.has(lower)) freq.set(lower, (freq.get(lower) ?? 0) + 1);
  }
  const repeatedWords = Array.from(freq.entries())
    .filter(([, count]) => count >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([word, count]) => ({ word, count }));

  type MatchSpan = { start: number; end: number; kind: ClarityFlagKind; note: string };
  const matches: MatchSpan[] = [];
  PASSIVE_RE.lastIndex = 0;
  for (const m of normalized.matchAll(PASSIVE_RE)) {
    if (m.index !== undefined) matches.push({ start: m.index, end: m.index + m[0].length, kind: "passive", note: "Passive voice" });
  }
  FILLER_RE.lastIndex = 0;
  for (const m of normalized.matchAll(FILLER_RE)) {
    if (m.index !== undefined) matches.push({ start: m.index, end: m.index + m[0].length, kind: "filler", note: "Hedge or filler phrase" });
  }
  // Preserve actionable filler phrases even when the passive heuristic covers them.
  const fillers = matches.filter(match => match.kind === "filler");
  let firstFiller = 0;
  const annotations = matches.flatMap(match => {
    if (match.kind === "filler") return [match];
    let parts = [match];
    while (firstFiller < fillers.length && fillers[firstFiller]!.end <= match.start) firstFiller++;
    for (let i = firstFiller; i < fillers.length; i++) {
      const filler = fillers[i]!;
      if (filler.start >= match.end) break;
      parts = parts.flatMap(part => {
        if (filler.end <= part.start || filler.start >= part.end) return [part];
        return [
          ...(part.start < filler.start ? [{ ...part, end: filler.start }] : []),
          ...(filler.end < part.end ? [{ ...part, start: filler.end }] : []),
        ];
      });
    }
    return parts;
  }).sort((a, b) => a.start - b.start || b.end - a.end);

  const spans: ClaritySpan[] = [];
  let cursor = 0;
  for (const m of annotations) {
    if (m.start < cursor) continue;
    if (m.start > cursor) spans.push({ text: normalized.slice(cursor, m.start) });
    spans.push({ text: normalized.slice(m.start, m.end), kind: m.kind, note: m.note });
    cursor = m.end;
  }
  if (cursor < normalized.length) spans.push({ text: normalized.slice(cursor) });

  return {
    wordCount,
    sentenceCount,
    syllableCount,
    avgSentenceLength,
    fleschReadingEase,
    fleschKincaidGrade,
    passiveCount: matches.filter(m => m.kind === "passive").length,
    fillerCount: matches.filter(m => m.kind === "filler").length,
    longSentenceCount: longSentences.length,
    longSentences,
    repeatedWords,
    spans,
  };
}

/** Remove only the selected phrase and its redundant adjacent horizontal space. */
export function removeClarityFiller(text: string, start: number, end: number, expected: string): string {
  const normalized = text.replace(/\r\n?/g, "\n");
  if (normalized.slice(start, end) !== expected) return text;
  let before = normalized.slice(0, start);
  let after = normalized.slice(end);
  if (!before || before.endsWith("\n")) after = after.replace(/^[ \t]+/, "");
  else if (!after || /^[.,!?;:)\n]/.test(after)) before = before.replace(/[ \t]+$/, "");
  else if (/[ \t]$/.test(before)) after = after.replace(/^[ \t]+/, "");
  return before + after;
}
