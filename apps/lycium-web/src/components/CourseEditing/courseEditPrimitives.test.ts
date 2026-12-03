import { describe, expect, it } from "vitest";
import { createBlockTemplate } from "./courseEditPrimitives";

describe("createBlockTemplate", () => {
  it("creates a standalone equation block", () => {
    const block = createBlockTemplate("equation", "F_net = m a\nW = F d");

    expect(block).toMatchObject({
      type: "equation",
      title: "Equation",
      equations: ["F_net = m a", "W = F d"],
      notation: "ascii",
    });
  });

  it("creates a structured worked example block", () => {
    const block = createBlockTemplate("workedExample", "Find the resultant force.");

    expect(block).toMatchObject({
      type: "workedExample",
      problem: "Find the resultant force.",
      given: expect.any(Array),
      find: expect.any(Array),
      workedAnswer: expect.any(String),
      check: expect.any(String),
    });
    expect(block.steps?.[0]?.equation).toBeTruthy();
  });

  it("creates configured native course activity blocks without replacing instrument logic", () => {
    expect(createBlockTemplate("toolActivity", "Build a carbon isotope.")).toMatchObject({
      type: "toolActivity",
      toolId: "atom-studio",
      assistance: "guided",
      instructions: "Build a carbon isotope.",
      initialDocument: { version: 1, protons: 6, neutrons: 6, electrons: 6 },
    });
    expect(createBlockTemplate("slideshow", "chemistry-atomic-structure-demo")).toMatchObject({
      type: "slideshow",
      presentationRef: "chemistry-atomic-structure-demo",
      slideIndices: expect.arrayContaining([0, 14]),
    });
  });
});
