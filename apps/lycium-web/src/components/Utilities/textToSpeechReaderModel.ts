export type TextReaderSettings = { text: string; voiceURI: string; rate: number; speedWpm: number; rulerEnabled: boolean };
export const DEFAULT_TEXT_READER_SETTINGS: TextReaderSettings = { text: "", voiceURI: "", rate: 1, speedWpm: 300, rulerEnabled: false };

export function normalizeTextReaderSettings(value: unknown): TextReaderSettings {
  if (!value || typeof value !== "object") return DEFAULT_TEXT_READER_SETTINGS;
  const raw = value as Partial<TextReaderSettings>;
  return {
    text: typeof raw.text === "string" ? raw.text.slice(0, 20_000) : "",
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
