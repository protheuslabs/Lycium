import { describe, expect, it } from "vitest";
import { gradeAtomTask, parseAssessmentDocument } from "./assessmentModel";
import { createAtomicDocument } from "../Atom/atomicModel";

const atomFixture = {
  format: "lycium-assessment", version: 1, id: "assessment-test", revision: 1, title: "Atomic identity", description: "",
  grading: "graded", passingScore: 70, completionPolicy: "all_tasks",
  tasks: [{ id: "carbon", type: "atom", title: "Carbon", instructions: "Construct carbon-12.",
    initialDocument: { version: 1, protons: 0, neutrons: 0, electrons: 0, orbitals: [], orbitalSource: "generated" },
    requirements: { protons: 6, neutrons: 6, electrons: 6, requireGroundState: true } }],
};

describe("standalone assessment document", () => {
  it("accepts the atom practical fixture and evaluates the requested configuration deterministically", () => {
    const assessment = parseAssessmentDocument(atomFixture);
    const task = assessment.tasks[0];
    expect(task?.type).toBe("atom");
    if (!task || task.type !== "atom") throw new Error("Fixture must contain an atom task.");
    expect(gradeAtomTask(createAtomicDocument(6, 6, 6), task.requirements).correct).toBe(true);
    expect(gradeAtomTask(createAtomicDocument(6, 7, 6), task.requirements).correct).toBe(false);
  });

  it("rejects duplicate task identifiers and invalid quiz answer indexes", () => {
    const valid = parseAssessmentDocument(atomFixture);
    const first = valid.tasks[0]!;
    expect(() => parseAssessmentDocument({ ...valid, tasks: [first, { ...first }] })).toThrow(/unique ID/);
    expect(() => parseAssessmentDocument({ ...valid, tasks: [{ id: "q", type: "quiz", title: "Quiz", instructions: "Choose.", data: { questions: [{ question: "Q", options: ["A", "B"], answer: 2 }] } }] })).toThrow(/invalid question/);
  });

  it("supports an ungraded assignment without a passing-score field", () => {
    const value = parseAssessmentDocument({ ...atomFixture, grading: "ungraded", passingScore: undefined, tasks: [{ id: "write", type: "response", title: "Explain", instructions: "Explain your reasoning.", prompt: "Why does atomic number define identity?", required: true }] });
    expect(value.grading).toBe("ungraded");
    expect(value.passingScore).toBeUndefined();
  });

  it("accepts negative integer charge requirements and rejects fractional or out-of-range charges", () => {
    const valid = parseAssessmentDocument({ ...atomFixture, tasks: [{ ...atomFixture.tasks[0], requirements: { protons: 11, electrons: 10, charge: 1 } }] });
    expect(valid.tasks[0]).toMatchObject({ type: "atom", requirements: { charge: 1 } });
    const negativeIon = parseAssessmentDocument({ ...atomFixture, tasks: [{ ...atomFixture.tasks[0], requirements: { protons: 17, electrons: 18, charge: -1 } }] });
    expect(negativeIon.tasks[0]).toMatchObject({ type: "atom", requirements: { charge: -1 } });
    expect(() => parseAssessmentDocument({ ...atomFixture, tasks: [{ ...atomFixture.tasks[0], requirements: { protons: 17, charge: -1.5 } }] })).toThrow(/invalid charge/);
    expect(() => parseAssessmentDocument({ ...atomFixture, tasks: [{ ...atomFixture.tasks[0], requirements: { protons: 17, charge: -119 } }] })).toThrow(/invalid charge/);
  });

  it("validates bounded Reader and Video assignment references", () => {
    const assignment = parseAssessmentDocument({ ...atomFixture, grading: "ungraded", passingScore: undefined, tasks: [
      { id: "reading", type: "reader", title: "Read section", instructions: "Read the assigned section.", required: true, reference: { publicationId: "open-chemistry", startSection: "section-4", endSection: "section-5", mode: "excerpt" } },
      { id: "video", type: "video", title: "Watch clip", instructions: "Watch the assigned clip.", required: true, reference: { url: "https://example.org/lecture.mp4", startSeconds: 30, endSeconds: 90, mode: "excerpt" } },
    ] });
    expect(assignment.tasks.map(task => task.type)).toEqual(["reader", "video"]);
    expect(() => parseAssessmentDocument({ ...assignment, tasks: [{ ...assignment.tasks[1]!, reference: { url: "javascript:alert(1)" } }] })).toThrow(/HTTP video URL/);
  });

  it("rejects unsupported document fields and malformed atomic grading requirements", () => {
    const valid = parseAssessmentDocument(atomFixture);
    expect(() => parseAssessmentDocument({ ...valid, privateAnswerKey: "not supported" })).toThrow(/unsupported properties/);
    const task = valid.tasks[0]!;
    if (task.type !== "atom") throw new Error("Fixture must contain an atom task.");
    expect(() => parseAssessmentDocument({ ...valid, tasks: [{ ...task, requirements: { protons: 6, requireGroundState: "yes" } }] })).toThrow(/invalid requireGroundState/);
    expect(() => parseAssessmentDocument({ ...valid, tasks: [{ ...task, requirements: { protons: 0 } }] })).toThrow(/invalid protons/);
    expect(() => parseAssessmentDocument({ ...valid, tasks: [{ ...task, requirements: { surprisingRule: true } }] })).toThrow(/supported deterministic requirements/);
  });
});

describe("generated assessment tasks", () => {
  it("preserves the published revision and rejects altered snapshots", async () => {
    const { generateProceduralQuestion } = await import("./proceduralPractice");
    const question = generateProceduralQuestion("sat-solve-linear-equation", 42, 1);
    const document = {
      format: "lycium-assessment", version: 1, id: "generated-test", revision: 1, title: "Generated test", description: "",
      grading: "graded", passingScore: 70, completionPolicy: "all_tasks",
      tasks: [{ id: "generated", type: "generated", title: "Linear equation", instructions: "Enter a number.", question }],
    };
    expect(parseAssessmentDocument(JSON.parse(JSON.stringify(document)))).toEqual(document);
    expect(() => parseAssessmentDocument({ ...document, tasks: [{ ...document.tasks[0], question: { ...question, answer: 123456 } }] })).toThrow(/does not match/);
    expect(() => generateProceduralQuestion("sat-solve-linear-equation", 42, 999)).toThrow(/Unknown/);
  });
});
