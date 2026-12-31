export type TextReaderSettings = { text: string; voiceURI: string; rate: number; speedWpm: number; rulerEnabled: boolean };
export const DEFAULT_TEXT_READER_SETTINGS: TextReaderSettings = { text: "", voiceURI: "", rate: 1, speedWpm: 300, rulerEnabled: false };

export type SpeechChunk = { id: string; text: string };
export type TimedSpeechSentence = { index: number; text: string; startSec: number; endSec: number };

export function splitSpeechSentences(text: string): string[] {
  const normalized = text.replace(/\r\n?/g, "\n").trim();
  if (!normalized) return [];
  const paragraphs = normalized.split(/\n\s*\n+/).map(value => value.trim()).filter(Boolean);
  return paragraphs.flatMap(paragraph =>
    typeof Intl.Segmenter === "function"
      ? Array.from(new Intl.Segmenter(undefined, { granularity: "sentence" }).segment(paragraph), part => part.segment.trim()).filter(Boolean)
      : paragraph.match(/[^.!?]+(?:[.!?]+[”’"')\]]*|$)/gu)?.map(value => value.trim()).filter(Boolean) ?? [paragraph],
  );
}

export function activeTimedSentenceIndex(sentences: readonly Pick<TimedSpeechSentence, "startSec" | "endSec">[], currentTime: number): number {
  if (!sentences.length || !Number.isFinite(currentTime) || currentTime < 0) return -1;
  const idx = sentences.findIndex(item => currentTime >= item.startSec && currentTime < item.endSec);
  if (idx >= 0) return idx;
  return currentTime >= sentences[sentences.length - 1]!.startSec ? sentences.length - 1 : 0;
}

/** Groups complete sentences for more natural prosody while keeping worker requests bounded. */
export function splitSpeechIntoChunks(text: string, targetCharacters = 420): SpeechChunk[] {
  const normalized = text.replace(/\r\n?/g, "\n").trim();
  if (!normalized) return [];
  const paragraphs = normalized.split(/\n\s*\n+/).map(value => value.trim()).filter(Boolean);
  const chunks: SpeechChunk[] = [];
  const push = (value: string) => {
    const clean = value.trim();
    if (clean) chunks.push({ id: String(chunks.length), text: clean });
  };
  const splitLongSentence = (sentence: string) => {
    const clauses = sentence.split(/(?<=[,;:])\s+/u);
    const result: string[] = [];
    let current = "";
    for (const clause of clauses) {
      if (clause.length > targetCharacters * 1.8) {
        const words = clause.split(/\s+/u);
        for (const word of words) {
          if (current && current.length + word.length + 1 > targetCharacters) { result.push(current); current = ""; }
          current = current ? `${current} ${word}` : word;
        }
      } else if (current && current.length + clause.length + 1 > targetCharacters) {
        result.push(current);
        current = clause;
      } else current = current ? `${current} ${clause}` : clause;
    }
    if (current) result.push(current);
    return result;
  };

  for (const paragraph of paragraphs) {
    const sentences = splitSpeechSentences(paragraph);
    let current = "";
    for (const sentence of sentences) {
      const pieces = sentence.length > targetCharacters * 1.8 ? splitLongSentence(sentence) : [sentence];
      for (const piece of pieces) {
        if (current && current.length + piece.length + 1 > targetCharacters) { push(current); current = ""; }
        current = current ? `${current} ${piece}` : piece;
      }
    }
    push(current);
  }
  return chunks;
}

export function normalizeTextReaderSettings(value: unknown): TextReaderSettings {
  if (!value || typeof value !== "object") return DEFAULT_TEXT_READER_SETTINGS;
  const raw = value as Partial<TextReaderSettings>;
  return {
    text: typeof raw.text === "string" ? raw.text : "",
    voiceURI: typeof raw.voiceURI === "string" ? raw.voiceURI : "",
    rate: typeof raw.rate === "number" && Number.isFinite(raw.rate) ? Math.min(2, Math.max(.6, raw.rate)) : 1,
    speedWpm: typeof raw.speedWpm === "number" && Number.isFinite(raw.speedWpm) ? Math.min(800, Math.max(100, Math.round(raw.speedWpm / 25) * 25)) : 300,
    rulerEnabled: raw.rulerEnabled === true,
  };
}

export function splitReadingWords(text: string): string[] {
  return text.trim().match(/\S+/gu) ?? [];
}

export function readingLineCount(text: string): number {
  return text.split("\n").length;
}

export function estimateSpeechMinutes(text: string, rate: number): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return words ? Math.max(1, Math.ceil(words / (180 * rate))) : 0;
}

/** Preserve UTF-8 script text; reject lossy decoding rather than speaking replacement characters. */
export function decodeSpeechScript(bytes: ArrayBuffer): string {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (!text.trim() || text.includes("\0")) throw new Error("empty or binary");
    return text;
  } catch {
    throw new Error("Choose a readable UTF-8 plain-text script.");
  }
}
