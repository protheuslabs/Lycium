import { describe, expect, it } from "vitest";
import { analyzeWritingClarity, countWordSyllables, removeClarityFiller } from "./writingClarityModel";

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

it("does not count punctuation-only tokens as words or sentences", () => {
  expect(analyzeWritingClarity("---\n...\n''")).toMatchObject({wordCount:0,sentenceCount:0});
  expect(analyzeWritingClarity("One sentence.\n---")).toMatchObject({wordCount:2,sentenceCount:1});
});
it("removes selected filler cleanly at boundaries without altering other occurrences", () => {
  expect(removeClarityFiller("really useful",0,6,"really")).toBe("useful");
  expect(removeClarityFiller("Useful really.",7,13,"really")).toBe("Useful.");
  expect(removeClarityFiller("really really useful",7,13,"really")).toBe("really useful");
  expect(removeClarityFiller("changed",0,6,"really")).toBe("changed");
});

it("keeps overlapping passive and filler annotations reviewable without duplicating text", () => {
  const draft = "The test was really conducted. The test was quickly repeated.";
  const report = analyzeWritingClarity(draft);
  expect(report.passiveCount).toBe(2);
  expect(report.fillerCount).toBe(1);
  expect(report.spans.map(span => span.text).join("")).toBe(draft);
  expect(report.spans.filter(span => span.kind === "filler").map(span => span.text)).toEqual(["really"]);
  expect(report.spans.filter(span => span.kind === "passive").map(span => span.text)).toEqual(["was ", " conducted", "was quickly repeated"]);
  const offset = draft.indexOf("really");
  expect(removeClarityFiller(draft, offset, offset + 6, "really")).toBe("The test was conducted. The test was quickly repeated.");
});
