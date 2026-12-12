import { describe, expect, it } from "vitest";
import { analyzeWritingClarity, countWordSyllables } from "./writingClarityModel";

describe("writing clarity model", () => {
  it("counts syllables and computes Flesch readability metrics", () => {
    expect(countWordSyllables("cat")).toBe(1);
    expect(countWordSyllables("respiration")).toBeGreaterThanOrEqual(4);
    const report = analyzeWritingClarity("Simple clear writing helps readers focus. Short sentences work well.");
    expect(report.wordCount).toBe(10);
    expect(report.sentenceCount).toBe(2);
    expect(report.fleschReadingEase).toBeGreaterThan(50);
  });

  it("flags passive voice, filler words, repeated words, and long sentences", () => {
    const sample =
      "The lab test was basically conducted very rapidly by our team and it was basically repeated. " +
      "This single long practice sentence deliberately keeps going on and on to ensure we clearly cross twenty eight words total so the pacing detector triggers its length warning cleanly.";
    const report = analyzeWritingClarity(sample);
    expect(report.passiveCount).toBeGreaterThanOrEqual(1);
    expect(report.fillerCount).toBeGreaterThanOrEqual(3);
    expect(report.longSentenceCount).toBe(1);
    expect(report.repeatedWords.some(w => w.word === "basically" && w.count === 2)).toBe(false); // threshold >= 3
  });
});
