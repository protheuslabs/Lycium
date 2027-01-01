import { describe, expect, it } from "vitest";
import { calculateGpa, calculateGpaSummary, calculateWeightedGrade, weightedGradeSummary, estimateWordBudget, combineGpaPeriods, countText, keywordFrequencies, estimateDuration, estimateReadingAndSpeaking, requiredFinalExamScore, roundMinimumExamScore } from "./AcademicUtilityModel";

describe("GPA calculation", () => {
  it("supports credit weighting and selectable grade scales", () => {
    expect(calculateGpa("A, B", "3, 1", "4.0")).toBe(3.75);
    expect(calculateGpa("A+", "3", "4.3")).toBe(4.3);
  });
  it("rejects unknown grades and mismatched credits", () => {
    expect(() => calculateGpa("A, Z", "3, 3", "4.0")).toThrow("Use letter grades");
    expect(() => calculateGpa("A, B", "3", "4.0")).toThrow("one credit value");
  });
  it("combines old and current GPA periods by completed graded credits", () => {
    expect(combineGpaPeriods([{ gpa: 3.5, credits: 30 }, { gpa: 4, credits: 15 }])).toBe(3.6666666666666665);
    expect(() => combineGpaPeriods([{ gpa: 5.1, credits: 3 }])).toThrow("valid GPA values");
    expect(() => combineGpaPeriods([{ gpa: 4, credits: 0 }])).toThrow("positive graded credits");
  });
});

describe("weighted course grades", () => {
  it("calculates a weighted mean only when the weights total 100", () => {
    expect(calculateWeightedGrade("90, 80", "40, 60")).toBe(84);
    expect(() => calculateWeightedGrade("90,80", "40,50")).toThrow("sum to 100");
  });
  it("validates score and weight ranges", () => {
    expect(() => calculateWeightedGrade("110", "100")).toThrow("between 0 and 100");
    expect(() => calculateWeightedGrade("90", "100,0")).toThrow("one weight");
  });
});

describe("required final-exam grade", () => {
  it("calculates attainable and unattainable target scores", () => {
    expect(requiredFinalExamScore(90, 85, 80, 20)).toBe(110);
    expect(requiredFinalExamScore(80, 85, 80, 20)).toBe(60);
    expect(requiredFinalExamScore(60, 85, 80, 20)).toBe(-40);
  });
  it("requires valid course and exam weights", () => {
    expect(() => requiredFinalExamScore(90, 85, 70, 20)).toThrow("total 100%");
  });
});

describe("text counts and time estimates", () => {
  it("counts Unicode words, characters, sentences, and paragraphs", () => {
    expect(countText("Café molecules.\n\nAtoms—ions!")).toEqual({ words: 4, characters: 28, charactersWithoutSpaces: 25, sentences: 2, paragraphs: 2 });
  });
  it("ranks the same words it counts, ignoring apostrophe style and accent encoding", () => {
    const text = "Don’t don't 'DON’T' co-op co-op Café Cafe\u0301 3.14 the";
    expect(countText(text).words).toBe(9);
    expect(keywordFrequencies(text, true)).toEqual([
      ["don't", 3], ["café", 2], ["co-op", 2], ["3.14", 1],
    ]);
    expect(keywordFrequencies(text, false)).toContainEqual(["the", 1]);
    expect(countText("word--word")).toMatchObject({ words: 2 });
  });

  it("estimates reading and speaking durations and validates rates", () => {
    expect(estimateDuration(1000, 200)).toEqual({ minutes: 5, seconds: 300, display: "5 min 0 sec" });
    expect(estimateDuration(1000, 125).display).toBe("8 min 0 sec");
    expect(() => estimateDuration(-1, 0)).toThrow("nonnegative whole number");
  });
});

describe("mixed timing inputs and Unicode text", () => {
  it("counts an astral character consistently in both totals", () => {
    expect(countText("a 🌱 b")).toMatchObject({ characters: 5, charactersWithoutSpaces: 3 });
  });

  it("keeps the other estimate visible when either rate is invalid", () => {
    expect(estimateReadingAndSpeaking("120", "", "120")).toEqual({
      reading: null, speaking: "1 min 0 sec", errors: ["Enter a positive reading rate."],
    });
    expect(estimateReadingAndSpeaking("120", "120", "-1")).toEqual({
      reading: "1 min 0 sec", speaking: null, errors: ["Enter a positive speaking rate."],
    });
  });

  it("distinguishes a missing word count from an explicit zero", () => {
    expect(estimateReadingAndSpeaking("", "120", "120")).toMatchObject({ reading: null, speaking: null });
    expect(estimateReadingAndSpeaking("0", "120", "120")).toEqual({
      reading: "0 min 0 sec", speaking: "0 min 0 sec", errors: [],
    });
  });
});

it("rounds attainable final exam minimums upward without shifting exact hundredths", () => {
  expect(roundMinimumExamScore(requiredFinalExamScore(90, 90.2495, 80, 20))).toBe(89.01);
  expect(roundMinimumExamScore(requiredFinalExamScore(90, 90, 80, 20))).toBe(90);
  expect(roundMinimumExamScore(99.999)).toBe(100);
  expect(roundMinimumExamScore(0.0000001)).toBe(0.01);
});

it("returns the same validated credits for GPA projection regardless of delimiters", () => {
  for (const credits of ["3, 4, 3", "3 4 3", "3; 4; 3"]) {
    expect(calculateGpaSummary("A B+ A-", credits, "4.0")).toEqual({ gpa: 3.63, gradedCredits: 10 });
  }
});


it("rejects unsafe duration counts without hiding a valid companion estimate", () => {
  expect(() => estimateDuration(1000, 1e-320)).toThrow("supported numeric range");
  expect(estimateReadingAndSpeaking("1000", "1e-320", "130")).toEqual({reading:null, speaking:"7 min 42 sec", errors:["The reading duration is outside the supported numeric range."]});
  expect(estimateReadingAndSpeaking("1000", "220", "1e-20")).toEqual({reading:"4 min 33 sec", speaking:null, errors:["The speaking duration is outside the supported numeric range."]});
  expect(estimateReadingAndSpeaking("9007199254740992", "220", "130")).toMatchObject({reading:null,speaking:null});
});

it("excludes pass and withdrawal courses from graded credits and rejects no-grade terms", () => {
  expect(calculateGpaSummary("A P W B", "3 5 3 1", "4.0")).toEqual({gpa:3.75, gradedCredits:4});
  expect(() => calculateGpaSummary("P W", "2 3", "4.0")).toThrow("No graded credits");
  expect(() => calculateGpaSummary("A A","1e308 1e308","4.0")).toThrow("supported numeric range");
});
it("distinguishes pending categories from a scored zero", () => {
  expect(weightedGradeSummary("90, -", "40, 60")).toEqual({grade:90,gradedWeight:40});
  expect(weightedGradeSummary("90, 0", "40, 60")).toEqual({grade:36,gradedWeight:100});
  expect(() => weightedGradeSummary("-, -", "40, 60")).toThrow("scored category");
  expect(() => calculateWeightedGrade("90, -", "40, 60")).toThrow("Scores must");
});
it("does not count decimal punctuation as sentence boundaries", () => {
  expect(countText("Pi is 3.14. Mass is 1.2 kg.").sentences).toBe(2);
});
it("calculates whole word budgets without exceeding the available time", () => {
  expect(estimateWordBudget("2.5","130")).toBe(325);
  expect(estimateWordBudget("0.3","129")).toBe(38);
  expect(estimateWordBudget("","130")).toBeNull();
  expect(estimateWordBudget("10","0")).toBeNull();
  expect(estimateWordBudget("1e100","130")).toBeNull();
});
