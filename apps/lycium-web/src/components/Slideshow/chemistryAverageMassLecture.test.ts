import { describe, expect, it } from "vitest";
import { createChemistryAverageMassLecture } from "./chemistryAverageMassLecture";

describe("average atomic mass visual lecture", () => {
  it("creates a deterministic, renderer-valid lecture with a script on every slide", () => {
    const first = createChemistryAverageMassLecture();
    const second = createChemistryAverageMassLecture();
    expect(first).toEqual(second);
    expect(first.slides).toHaveLength(13);
    expect(first.slides.every(slide => slide.notes.trim().length > 80)).toBe(true);
    expect(new Set(first.slides.flatMap(slide => slide.objects.map(object => object.id))).size)
      .toBe(first.slides.reduce((count, slide) => count + slide.objects.length, 0));
    expect(first.slides.map(slide => slide.title)).toContain("Add the weighted contributions");
  });
});
