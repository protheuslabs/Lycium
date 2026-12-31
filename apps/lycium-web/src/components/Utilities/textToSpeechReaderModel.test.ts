import { describe, expect, it } from "vitest";
import { activeTimedSentenceIndex, estimateSpeechMinutes, normalizeTextReaderSettings, readingLineCount, splitReadingWords, splitSpeechIntoChunks, splitSpeechSentences } from "./textToSpeechReaderModel";
import { decodeSpeechScript } from "./textToSpeechReaderModel";
import { estimateGeneratedAudioSeconds, extensionlessSpeechFilename, formatSpeechTime } from "./textToSpeechReaderSettings";
import { formatLectureAudioTime, getLectureSentenceOffsets } from "../ContentView/lectureNarrationFormat";

describe("browser text reader settings", () => {
  it("formats generated-audio estimates and safe WAV filenames", () => {
    expect(estimateGeneratedAudioSeconds("one two three", 1)).toBeCloseTo(3 / 175 * 60);
    expect(estimateGeneratedAudioSeconds("  ", 1)).toBe(0);
    expect(formatSpeechTime(3661.9)).toBe("61:01");
    expect(extensionlessSpeechFilename("  lecture draft.wav ")).toBe("lecture-draft");
    expect(extensionlessSpeechFilename("bad/name?.wav")).toBe("bad-name-");
  });

  it("keeps lecture sentence offsets aligned with provided or segmented text", () => {
    expect(getLectureSentenceOffsets("First. Second!", [0, 8])).toEqual([0, 8]);
    expect(getLectureSentenceOffsets("First. Second!")).toEqual([0, 7]);
    expect(formatLectureAudioTime(65.9)).toBe("1:05");
  });

  it("normalizes saved text, voice, and a supported speech rate", () => {
    expect(normalizeTextReaderSettings({ text: "Read this", voiceURI: "en-test", rate: 1.4 })).toEqual({ text: "Read this", voiceURI: "en-test", rate: 1.4, speedWpm: 300, rulerEnabled: false });
    expect(normalizeTextReaderSettings({ text: "x".repeat(20_050), rate: 8 }).text).toHaveLength(20_050);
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

  it("groups sentence boundaries and preserves paragraph breaks for progressive generation", () => {
    const chunks = splitSpeechIntoChunks("First sentence. Second sentence.\n\nA new paragraph follows.");
    expect(chunks.map(chunk => chunk.text)).toEqual(["First sentence. Second sentence.", "A new paragraph follows."]);
    expect(chunks.map(chunk => chunk.id)).toEqual(["0", "1"]);
  });

  it("supports substantial passages without a fixed document character cap", () => {
    const passage = Array.from({ length: 1600 }, (_, index) => `Sentence ${index + 1} explains a useful idea.`).join(" ");
    const chunks = splitSpeechIntoChunks(passage);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.map(chunk => chunk.text).join(" ")).toBe(passage);
  });

  it("splits sentences and resolves active spoken sentence by audio timestamp", () => {
    expect(splitSpeechSentences("First sentence. Second sentence!\n\nThird line?")).toEqual(["First sentence.", "Second sentence!", "Third line?"]);
    const timeline = [{ startSec: 0, endSec: 1.5 }, { startSec: 1.5, endSec: 3.2 }, { startSec: 3.2, endSec: 5 }];
    expect(activeTimedSentenceIndex(timeline, 0.4)).toBe(0);
    expect(activeTimedSentenceIndex(timeline, 1.5)).toBe(1);
    expect(activeTimedSentenceIndex(timeline, 4.8)).toBe(2);
    expect(activeTimedSentenceIndex([], 1)).toBe(-1);
  });
});

describe("UTF-8 speech script imports", () => {
  it("preserves Unicode text and removes a UTF-8 byte order mark", () => {
    expect(decodeSpeechScript(new TextEncoder().encode("\uFEFFCafé 漢字").buffer)).toBe("Café 漢字");
  });
  it("rejects invalid UTF-8, binary null bytes, and empty text", () => {
    for (const bytes of [new Uint8Array([0xff, 0xfe]), new Uint8Array([65, 0]), new TextEncoder().encode("  ")]) {
      expect(() => decodeSpeechScript(bytes.buffer as ArrayBuffer)).toThrow(/UTF-8/);
    }
  });
});
