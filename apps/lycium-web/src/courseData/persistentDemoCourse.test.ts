import { describe, expect, it } from "vitest";
import { validateLyciumCourseEntry } from "@lycium/contracts";
import type { LyciumCourseEntry } from "@lycium/contracts";
import courseData from "./persistentDemoCourse.json";
import atomicArtifact from "../../public/educational-artifacts/chemistry-atomic-identity-isotopes-v2/1.json";
import averageMassArtifact from "../../public/educational-artifacts/chemistry-average-atomic-mass-v1/2.json";
import stoichiometryArtifact from "../../public/educational-artifacts/chemistry-stoichiometry-quantities-v1/1.json";
import atomPracticeArtifact from "../../public/educational-artifacts/assessment-8bc2cc45b9db585a0b190d75b6b1c185/1.json";
import atomAssessmentArtifact from "../../public/educational-artifacts/assessment-1eb0f2438c44661d3acf78fd2076141c/1.json";
import stoichiometryPracticeArtifact from "../../public/educational-artifacts/assessment-chemistry-stoichiometry-practice-v1/1.json";
import stoichiometryQuizArtifact from "../../public/educational-artifacts/assessment-chemistry-stoichiometry-check-v1/1.json";
import electronicStructureArtifact from "../../public/educational-artifacts/chem1210-electronic-structure-periodicity-v1/2.json";
import electronicStructureAssessmentArtifact from "../../public/educational-artifacts/assessment-chem1210-electronic-structure-periodicity-v1/1.json";
import electronicStructureReadingArtifact from "../../public/educational-artifacts/assessment-chem1210-electronic-structure-reading-v1/2.json";
import electronicStructurePracticalArtifact from "../../public/educational-artifacts/assessment-chem1210-electronic-structure-practical-v1/1.json";
import electronicStructureWrittenArtifact from "../../public/educational-artifacts/assessment-chem1210-electronic-structure-written-v1/1.json";
import electronicStructureCheckArtifact from "../../public/educational-artifacts/assessment-chem1210-electronic-structure-check-v1/1.json";
import { parseAssessmentDocument } from "../components/Assessments/assessmentModel";
import { parseSlideshow } from "../components/Slideshow/slideshowModel";

const courseEntry: LyciumCourseEntry = {
  key: "general-chemistry-artifact-production-sample",
  title: courseData.title,
  data: courseData as LyciumCourseEntry["data"],
  source: "local",
  status: "ready_for_review",
};

describe("artifact-first general chemistry production sample", () => {
  it("uses only exact, independent Slideshow or Assessment references in every learner-facing section", () => {
    expect(validateLyciumCourseEntry(courseEntry, { requireSources: true })).toEqual({ valid: true, errors: [] });
    expect(courseData.metadata?.contentComposition).toBe("independent-artifacts-v1");
    expect(courseData.modules).toHaveLength(3);

    for (const module of courseData.modules) {
      expect(module.sections.at(-1)?.sectionType).toBe("summary");
      for (const section of module.sections) {
        expect(section.content).toHaveLength(1);
        const artifact = section.content[0]!;
        expect(section.content.some(block => ["text", "equation", "workedExample", "conceptCards", "quiz", "toolActivity"].includes(block.type))).toBe(false);
        if (section.pageType === "learn") {
          expect(artifact).toMatchObject({ type: "slideshow", presentationVersion: expect.any(Number) });
          expect("presentationDocument" in artifact).toBe(false);
        } else {
          expect(artifact).toMatchObject({ type: "assessmentActivity", assessmentVersion: expect.any(Number) });
          expect("assessmentDocument" in artifact).toBe(false);
        }
      }
    }
  });

  it("rejects loose instructional blocks and unversioned artifact references in artifact-first courses", () => {
    const firstModule = courseData.modules[0]!;
    const firstLearn = firstModule.sections.find(section => section.pageType === "learn")!;
    const looseContentEntry: LyciumCourseEntry = {
      ...courseEntry,
      data: {
        ...courseData,
        modules: courseData.modules.map(module => module.id !== firstModule.id ? module : {
          ...module,
          sections: module.sections.map(section => section.id !== firstLearn.id ? section : {
            ...section,
            content: [...section.content, { type: "workedExample", title: "Loose example", steps: [] }],
          }),
        }),
      } as LyciumCourseEntry["data"],
    };
    const unversionedEntry: LyciumCourseEntry = {
      ...courseEntry,
      data: {
        ...courseData,
        modules: courseData.modules.map(module => module.id !== firstModule.id ? module : {
          ...module,
          sections: module.sections.map(section => section.id !== firstLearn.id ? section : {
            ...section,
            content: [{ ...section.content[0]!, presentationVersion: undefined }],
          }),
        }),
      } as LyciumCourseEntry["data"],
    };

    expect(validateLyciumCourseEntry(looseContentEntry).errors.join(" ")).toContain("exactly one independent learning artifact");
    expect(validateLyciumCourseEntry(looseContentEntry).errors.join(" ")).toContain("loose course content is not allowed");
    expect(validateLyciumCourseEntry(unversionedEntry).errors.join(" ")).toContain("versioned presentation reference");
  });

  it("validates native Atom Studio and Molecule Studio renderer exports with reproducible source documents", () => {
    const atomic = parseSlideshow(atomicArtifact.document);
    expect(atomic.slides).toHaveLength(9);
    const atomCaptures = atomic.slides.flatMap(slide => slide.objects).filter((object): object is Extract<typeof object, { type: "instrument" }> => object.type === "instrument" && object.toolType === "atom");
    expect(atomCaptures.map(item => [(item.sourceDocument as { protons: number }).protons, (item.sourceDocument as { neutrons: number }).neutrons])).toEqual([[6, 6], [6, 8]]);
    expect(atomCaptures.every(item => item.renderOptions.renderer === "atom-studio:AtomicDiagram")).toBe(true);
    expect(atomic.slides.flatMap(slide => slide.objects)).toContainEqual(expect.objectContaining({ type: "slide-application", applicationId: "atom-studio" }));

    const averageMass = parseSlideshow(averageMassArtifact.document);
    expect(averageMassArtifact.revision).toBe(2);
    const chlorine = averageMass.slides.flatMap(slide => slide.objects).filter((object): object is Extract<typeof object, { type: "instrument" }> => object.type === "instrument" && object.toolType === "atom");
    expect(chlorine.some(item => (item.sourceDocument as { protons: number; neutrons: number }).protons === 17 && (item.sourceDocument as { protons: number; neutrons: number }).neutrons === 18)).toBe(true);
    expect(chlorine.some(item => (item.sourceDocument as { protons: number; neutrons: number }).protons === 17 && (item.sourceDocument as { protons: number; neutrons: number }).neutrons === 20)).toBe(true);

    const stoichiometry = parseSlideshow(stoichiometryArtifact.document);
    expect(stoichiometry.slides).toHaveLength(11);
    const molecules = stoichiometry.slides.flatMap(slide => slide.objects).filter((object): object is Extract<typeof object, { type: "instrument" }> => object.type === "instrument" && object.toolType === "molecule");
    expect(molecules).toHaveLength(1);
    expect(molecules[0]?.renderOptions.renderer).toBe("molecule-studio:MoleculeDiagram");
    expect(molecules[0]?.sourceDocument).toBeTruthy();
  });

  it("contains substantive speaker scripts, source references, assignments, and a deterministic self-study assessment", () => {
    for (const artifact of [atomicArtifact, averageMassArtifact, stoichiometryArtifact]) {
      const document = parseSlideshow(artifact.document);
      expect(document.slides.every(slide => slide.notes.trim().split(/\s+/).length >= 45)).toBe(true);
      expect(artifact.visibility).toBe("public");
      expect(artifact.discoverable).toBe(false);
      expect(artifact.source_references.length).toBeGreaterThan(0);
    }

    const atomPractice = parseAssessmentDocument(atomPracticeArtifact.document);
    expect(atomPractice.grading).toBe("ungraded");
    expect(atomPractice.tasks.map(task => task.type)).toEqual(["reader", "atom", "response"]);
    const atomQuiz = parseAssessmentDocument(atomAssessmentArtifact.document);
    expect(atomQuiz.grading).toBe("graded");
    expect(atomQuiz.tasks[0]?.type).toBe("quiz");

    const practice = parseAssessmentDocument(stoichiometryPracticeArtifact.document);
    expect(practice.grading).toBe("ungraded");
    expect(practice.tasks.map(task => task.type)).toEqual(["reader", "response", "response"]);
    const quiz = parseAssessmentDocument(stoichiometryQuizArtifact.document);
    expect(quiz.grading).toBe("graded");
    expect(quiz.tasks[0]?.type).toBe("quiz");
    if (quiz.tasks[0]?.type === "quiz") expect(quiz.tasks[0].data.questions).toHaveLength(10);
    expect(stoichiometryQuizArtifact.document.description).toContain("not independently verified academic results");

    expect(courseData.sourceRecords?.find(source => source.id.endsWith("section-7-3"))?.sectionId).toContain("section-7-3");
    expect(courseData.sourceRecords?.find(source => source.id.endsWith("section-7-4"))?.sectionId).toContain("section-7-4");
    expect(courseData.sourceRecords?.[0]?.attribution).toContain("CC BY 4.0");
    expect(courseData.metadata?.scope?.limitations).toContain("Representative production sample, not a complete semester course.");
  });

  it("validates the Utah CHEM 1210 electronic-structure production benchmark and its independent artifacts", () => {
    const lecture = parseSlideshow(electronicStructureArtifact.document);
    const assessment = parseAssessmentDocument(electronicStructureAssessmentArtifact.document);
    const reading = parseAssessmentDocument(electronicStructureReadingArtifact.document);
    expect(electronicStructureReadingArtifact.revision).toBe(2);
    expect(reading.tasks[0]).toMatchObject({ type: "reader", reference: { startSection: expect.any(String), endSection: expect.any(String), mode: "excerpt" } });
    const practicalAssessment = parseAssessmentDocument(electronicStructurePracticalArtifact.document);
    const written = parseAssessmentDocument(electronicStructureWrittenArtifact.document);
    const knowledgeCheck = parseAssessmentDocument(electronicStructureCheckArtifact.document);
    const module = courseData.modules.find(item => item.id === "module-electronic-structure-periodicity");
    expect(module).toBeDefined();
    expect(module?.sections.at(-1)?.sectionType).toBe("summary");
    expect(module?.sections.map(section => section.content[0]?.type)).toEqual(["slideshow", "assessmentActivity", "assessmentActivity", "assessmentActivity", "assessmentActivity", "slideshow"]);
    expect(module?.sections.slice(1, 5).map(section => section.title)).toEqual([
      "Assigned Reading — Electron Configuration", "Practical — Construct Chlorine-37",
      "Written Assignment — Explain Periodic Trends", "Knowledge Check — Electronic Structure",
    ]);
    expect(module?.sections.slice(1, 5).map(section => "estimatedMinutes" in section ? section.estimatedMinutes : undefined)).toEqual([15, 15, 15, 10]);
    expect([reading, practicalAssessment, written, knowledgeCheck].map(document => document.tasks.map(task => task.type))).toEqual([["reader"], ["atom"], ["response"], ["quiz"]]);
    expect(lecture.slides).toHaveLength(24);
    expect(lecture.authoringMetadata).toMatchObject({ targetInstructionalMinutes: 50, reviewStatus: "needs-human-review" });
    expect(lecture.sourceReferences).toEqual(expect.arrayContaining([
      expect.objectContaining({ publicationId: "louis-general-chemistry-science-majors", editionId: expect.stringContaining("-r4"), sectionId: expect.stringContaining("section-3-4"), pages: [228, 243], license: "CC-BY-4.0" }),
      expect.objectContaining({ sectionId: expect.stringContaining("section-3-5"), pages: [244, 254] }),
    ]));
    expect(lecture.slides.every(slide => slide.notes.trim().split(/\s+/).length >= 130)).toBe(true);
    const spokenWords = lecture.slides.reduce((sum, slide) => sum + slide.notes.trim().split(/\s+/).length, 0);
    expect(spokenWords).toBeGreaterThanOrEqual(3850);
    expect(lecture.slides.flatMap(slide => slide.objects).filter(object => object.type === "slide-application" && object.applicationId === "atom-studio")).toHaveLength(5);
    expect(lecture.slides.flatMap(slide => slide.objects).some(object => object.type === "slide-application" && object.applicationId === "periodic-table")).toBe(true);
    const atomInstances = lecture.slides.flatMap(slide => slide.objects).filter(object => object.type === "slide-application" && object.applicationId === "atom-studio");
    expect(new Set(atomInstances.map(object => object.lineageId)).size).toBe(1);
    expect(atomInstances.every(object => object.type === "slide-application" && object.config.atomView === "configuration")).toBe(true);
    const blackboardInstances = lecture.slides.slice(15, 17).map(slide => slide.objects.find(object => object.type === "slide-application" && object.applicationId === "blackboard"));
    expect(blackboardInstances.every(object => object?.type === "slide-application" && object.lineageId === "es-blackboard-progressive")).toBe(true);
    const boardStates = blackboardInstances.map(object => object?.type === "slide-application" ? object.config.blackboardDocument as { objects: Array<{ id: string; type: string }> } : null);
    expect(boardStates[0]?.objects.some(object => object.type === "stroke")).toBe(false);
    expect(boardStates[1]?.objects.filter(object => object.type === "stroke").map(object => object.id)).toEqual([
      "phosphorus-3p-electron-1", "phosphorus-3p-electron-2", "phosphorus-3p-electron-3",
    ]);
    expect(boardStates[0]?.objects.map(object => object.id)).toEqual(expect.arrayContaining(boardStates[1]?.objects.filter(object => object.type !== "stroke").map(object => object.id) ?? []));
    const practical = practicalAssessment.tasks.find(task => task.id === "chlorine-37-atom-practical");
    expect(practical).toMatchObject({ type: "atom", requirements: { protons: 17, neutrons: 20, electrons: 17, requireGroundState: true } });
    expect(assessmentArtifactMetadata(electronicStructureArtifact)).toMatchObject({ authorship: "supervised-human-agent-authored", model: "none; live provider unavailable" });
    expect(knowledgeCheck.description).toContain("not independently verified academic results");
    expect(assessment.tasks.map(task => task.type)).toEqual(["quiz", "atom", "reader", "response"]); // retained historical revision
  });
});

function assessmentArtifactMetadata(value: typeof electronicStructureArtifact) {
  return value.metadata as Record<string, unknown>;
}
