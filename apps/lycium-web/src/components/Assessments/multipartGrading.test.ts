import { describe, expect, it } from "vitest";
import { exampleMultipart, gradeMultipart, parseMultipartDefinition, parseNumericResponse } from "./multipartGrading";
import { createAssessmentDocument, parseAssessmentDocument } from "./assessmentModel";

describe("deterministic multipart grading", () => {
  it("awards independent and method credit without double counting", () => {
    const definition = exampleMultipart();
    expect(gradeMultipart(definition, { a: "3", b: "15" })).toMatchObject({ score: 4, maxScore: 4, complete: true });
    const carried = gradeMultipart(definition, { a: "2", b: "10" });
    expect(carried).toMatchObject({ score: 1, maxScore: 4, complete: true });
    expect(carried.parts.map(part => part.status)).toEqual(["incorrect", "method-credit"]);
    expect(gradeMultipart(definition, { a: "2", b: "15" }).score).toBe(2);
    expect(gradeMultipart(definition, { a: "2", b: "9" }).score).toBe(0);
    expect(gradeMultipart(definition, { a: "", b: "0" }).complete).toBe(false);
  });

  it("supports choice parts and conditional paths with active denominators", () => {
    const definition = exampleMultipart();
    definition.parts.push({ id: "c", prompt: "Choose the unit.", weight: 3, interaction: { type: "choice", options: ["g", "cm"], answer: 0 },
      feedback: "Mass is measured in grams.", when: { partId: "a", outcome: "correct" } });
    const wrong = gradeMultipart(definition, { a: "2", b: "10", c: "0" });
    expect(wrong.maxScore).toBe(4);
    expect(wrong.parts[2]?.status).toBe("skipped");
    expect(gradeMultipart(definition, { a: "3", b: "15", c: "0" })).toMatchObject({ score: 7, maxScore: 7 });
  });

  it("rejects forward references and invalid credit policies", () => {
    const definition = exampleMultipart();
    definition.parts[0]!.when = { partId: "b", outcome: "correct" };
    expect(() => parseMultipartDefinition(definition)).toThrow(/earlier/);
    const invalid = exampleMultipart();
    invalid.parts[1]!.carriedForward!.credit = 2;
    expect(() => parseMultipartDefinition(invalid)).toThrow(/carried-forward/);
    expect(parseNumericResponse("3/2")).toBe(1.5);
    expect(parseNumericResponse("1/0")).toBeUndefined();
    expect(parseNumericResponse("2 + 2")).toBeUndefined();
  });

  it("round-trips multipart assessment documents", () => {
    const document = { ...createAssessmentDocument(), tasks: [{ id: "multi", type: "multipart", title: "Density", instructions: "Complete each part.", definition: exampleMultipart() }] };
    expect(parseAssessmentDocument(JSON.parse(JSON.stringify(document)))).toEqual(document);
  });
});
