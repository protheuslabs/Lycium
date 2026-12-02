import { describe, expect, it } from "vitest";
import { elements } from "../../chemistry-core/elements";
import { createBlackboardDocument } from "../Blackboard/blackboardModel";
import { blackboardVisual, periodicTableSvg } from "./scientificVisuals";

describe("Slideshow scientific visual captures", () => {
  it("renders all authoritative periodic table elements with family colors", () => {
    const capture = periodicTableSvg();
    expect(elements).toHaveLength(118);
    expect((capture.svg.match(/<g>/g) ?? [])).toHaveLength(118);
    expect(capture.svg).toContain("#c4ace4");
    expect(capture.sourceDocument).toMatchObject({ schema: "chemistry-core-elements-v1", elementCount: 118 });
  });

  it("captures the supplied Blackboard document and keeps its editable source", () => {
    const board = createBlackboardDocument();
    board.title = "Bonding sketch";
    const capture = blackboardVisual(board);
    expect(capture.svg).toContain("<svg");
    expect(capture.sourceDocument).toMatchObject({ id: board.id, title: "Bonding sketch" });
  });
});
