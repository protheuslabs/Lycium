import { describe, expect, it } from "vitest";
import { validateLyciumCourseEntry } from "@lycium/contracts";
import type { LyciumCourseEntry } from "@lycium/contracts";
import courseData from "./persistentDemoCourse.json";
import structureArtifact from "../../public/educational-artifacts/chemistry-atomic-structure-demo-v1/1.json";
import averageMassArtifact from "../../public/educational-artifacts/chemistry-average-atomic-mass-v1/1.json";
import practiceArtifact from "../../public/educational-artifacts/assessment-8bc2cc45b9db585a0b190d75b6b1c185/1.json";
import assessmentArtifact from "../../public/educational-artifacts/assessment-1eb0f2438c44661d3acf78fd2076141c/1.json";
import type { ContentBlock } from "../components/ContentView/contentViewTypes";
import { parseAssessmentDocument } from "../components/Assessments/assessmentModel";
import { parseSlideshow } from "../components/Slideshow/slideshowModel";

describe("persistent chemistry demonstration course", () => {
  it("publishes a reference-only course backed by independently validated artifacts and hosted Library sources", () => {
    const entry: LyciumCourseEntry = {
      key: "chemistry-atomic-structure-demo",
      title: courseData.title,
      data: courseData as LyciumCourseEntry["data"],
      source: "remote",
      status: "published",
    } as const;
    expect(validateLyciumCourseEntry(entry, { requireSources: true })).toEqual({ valid: true, errors: [] });

    const sections = courseData.modules[0]?.sections ?? [];
    expect(sections.filter(section => section.pageType === "learn")).toHaveLength(5);
    expect(sections.filter(section => section.pageType === "apply")).toHaveLength(2);
    const blocks = sections.flatMap(section => section.content as ContentBlock[]);
    const slideshows = blocks.filter(block => block.type === "slideshow");
    expect(slideshows).toHaveLength(2);
    expect(slideshows.every(block => !block.presentationDocument && Number.isInteger(block.presentationVersion))).toBe(true);

    const structure = parseSlideshow(structureArtifact.document);
    expect(structure.slides).toHaveLength(17);
    expect(structure.slides.flatMap(slide => slide.objects).some(object => object.type === "slide-application" && object.applicationId === "atom-studio")).toBe(true);
    expect(structure.slides.flatMap(slide => slide.objects).some(object => object.type === "slide-application" && object.applicationId === "periodic-table")).toBe(true);
    const averageMass = parseSlideshow(averageMassArtifact.document);
    expect(averageMass.slides).toHaveLength(13);
    expect(averageMass.slides.flatMap(slide => slide.objects).some(object => object.type === "slide-application" && object.applicationId === "periodic-table")).toBe(true);

    const assignment = sections.find(section => section.id === "atomic-identity-isotopes-assignment");
    const practiceRef = assignment?.content.find(block => block.type === "assessmentActivity");
    expect(practiceRef).toMatchObject({ assessmentRef: practiceArtifact.id, assessmentVersion: 1 });
    expect(assignment?.content.some(block => block.type === "toolActivity")).toBe(false);
    const practice = parseAssessmentDocument(practiceArtifact.document);
    expect(practice.grading).toBe("ungraded");
    expect(practice.tasks.map(task => task.type)).toEqual(["reader", "atom", "response"]);
    const atomTask = practice.tasks.find(task => task.type === "atom");
    expect(atomTask).toMatchObject({ requirements: { protons: 6, neutrons: 8, electrons: 6, elementSymbol: "C", massNumber: 14, charge: 0 } });
    const readerTask = practice.tasks.find(task => task.type === "reader");
    expect(readerTask).toMatchObject({ reference: { publicationId: "louis-general-chemistry-science-majors", editionId: expect.stringContaining("louis-general-chemistry-2022"), startSection: expect.stringContaining("section-2-3"), endSection: expect.stringContaining("section-2-3"), mode: "excerpt" } });

    const assessment = sections.find(section => section.id === "atomic-identity-isotopes-quiz");
    expect(assessment?.content).toEqual([expect.objectContaining({ type: "assessmentActivity", assessmentRef: assessmentArtifact.id, assessmentVersion: 1 })]);
    expect(parseAssessmentDocument(assessmentArtifact.document)).toMatchObject({ grading: "graded", tasks: [{ type: "quiz" }] });
    expect(blocks.some(block => block.type === "quiz")).toBe(false);
    expect(courseData.sourceRecords?.[0]?.url).toContain("book=louis-general-chemistry-science-majors");
    expect(courseData.sourceRecords?.[0]?.url).toContain("section=louis-7522fe2bf68a59bc338c834f6cd27d5a5f68584e69e54d81673d9288cc222605-r4-section-2-3");
    expect(courseData.sourceRecords?.[0]?.attribution).toContain("CC BY 4.0");

    const reviewedRevision = { ...courseData, metadata: { ...courseData.metadata, reviewRevision: 2, reviewNote: "Verified against BYU CHEM 105 curriculum evidence for partial topic alignment." } } as LyciumCourseEntry["data"];
    expect(validateLyciumCourseEntry({ ...entry, data: reviewedRevision }, { requireSources: true })).toEqual({ valid: true, errors: [] });
  });
});
