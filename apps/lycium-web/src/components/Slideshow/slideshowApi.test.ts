import { describe, expect, it } from "vitest";
import { createObject } from "../Blackboard/blackboardModel";
import { createSlideshowDocument, createSlide } from "./slideshowModel";
import { slideshowSlideSvg } from "./slideshowApi";

describe("Slideshow SVG export", () => {
  it("renders rich text marks and escapes run contents", () => {
    const document = createSlideshowDocument();
    const slide = createSlide("blank");
    const text = { ...createObject("text", { text: "A&B", x: 10, y: 20 }), id: "rich-text", instanceId: "instance", lineageId: "lineage", runs: [{ text: "A", bold: true }, { text: "&B", italic: true, underline: true }] };
    slide.objects = [text as typeof slide.objects[number]];
    document.slides = [slide];
    const svg = slideshowSlideSvg(document, slide.id);
    expect(svg).toContain("font-weight:700");
    expect(svg).toContain("font-style:italic;text-decoration:underline;");
    expect(svg).toContain("&amp;B");
  });
});
