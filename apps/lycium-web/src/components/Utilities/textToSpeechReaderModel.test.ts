import { describe, expect, it } from "vitest";
import { estimateSpeechMinutes, normalizeTextReaderSettings, readingLineCount, splitReadingWords } from "./textToSpeechReaderModel";

describe("browser text reader settings", () => {
  it("normalizes saved text, voice, and a supported speech rate", () => {
    expect(normalizeTextReaderSettings({ text: "Read this", voiceURI: "en-test", rate: 1.4 })).toEqual({ text: "Read this", voiceURI: "en-test", rate: 1.4, speedWpm: 300, rulerEnabled: false });
    expect(normalizeTextReaderSettings({ text: "x".repeat(20_050), rate: 8 }).text).toHaveLength(20_000);
    expect(normalizeTextReaderSettings({ rate: .2 }).rate).toBe(.6);
    expect(normalizeTextReaderSettings(null).rate).toBe(1);
  });

  it("estimates remaining read time from words and selected rate", () => {
    expect(estimateSpeechMinutes("one two three", 1)).toBe(1);
    expect(estimateSpeechMinutes("  ", 1)).toBe(0);
    expect(estimateSpeechMinutes(Array(181).fill("word").join(" "), 1)).toBe(2);
  });

  it("normalizes speed-reading rate and counts words and ruler lines", () => {
    expect(normalizeTextReaderSettings({ speedWpm: 325, rulerEnabled: true })).toMatchObject({ speedWpm: 325, rulerEnabled: true });
    expect(normalizeTextReaderSettings({ speedWpm: 900 }).speedWpm).toBe(800);
    expect(splitReadingWords(" One\n two   three ")).toEqual(["One", "two", "three"]);
    expect(readingLineCount("One\ntwo\n")).toBe(3);
  });
});
