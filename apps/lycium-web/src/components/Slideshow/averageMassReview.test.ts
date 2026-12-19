import { describe, expect, it } from "vitest";
import candidate from "../../../../../docs/course-production/drafts/average-atomic-mass-revision-3.json";
import { parseSlideshow } from "./slideshowModel";
import { materializeLectureSentences, resolveLectureApplicationConfig } from "./lectureScene";

describe("average mass review candidate", () => {
  it("validates the native document and preserves canonical scripts and source references", () => {
    const presentation = parseSlideshow(candidate.document);
    expect(presentation.slides.length).toBeGreaterThan(1);
    expect(presentation.sourceReferences?.length).toBeGreaterThan(0);
    for (const slide of presentation.slides) {
      expect(slide.lecture).toBeDefined();
      expect(materializeLectureSentences(slide.lecture!.sentences)).toBe(slide.notes);
    }
  });

  it("restores the native worked-example board at each narration boundary", () => {
    const presentation = parseSlideshow(candidate.document);
    const slide = presentation.slides.find(item => item.id === "average-mass-slide-7")!;
    const board = (sentence: number) =>
      resolveLectureApplicationConfig(slide, sentence).get("chlorine-board-lineage")?.blackboardDocument as { objects: unknown[] };
    const cueIndices = slide.lecture!.cues.map(cue => slide.lecture!.sentences.findIndex(sentence => sentence.id === cue.sentenceId));
    expect(cueIndices.every(index => index > 0)).toBe(true);
    expect([0, ...cueIndices, 0].map(sentence => board(sentence).objects.length)).toEqual([2, 5, 6, 2]);
  });

  it("checks the worked arithmetic and range", () => {
    const result = 34.96885 * 0.7576 + 36.96590 * 0.2424;
    expect(result).toBeCloseTo(35.45293492, 8);
    expect(result).toBeGreaterThan(34.96885);
    expect(result).toBeLessThan(36.96590);
    expect(20 * 0.8 + 22 * 0.2).toBeCloseTo(20.4);
  });
});
