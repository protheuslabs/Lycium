import { describe, expect, it } from "vitest";
import { validateLyciumCourseEntry } from "@lycium/contracts";
import type { LyciumCourseEntry } from "@lycium/contracts";
import courseData from "./persistentDemoCourse.json";
import { normalizePayload } from "../components/Quiz/quizNormalization";
import { areSelectionsCorrect } from "../components/Quiz/quizAttempts";
import type { ContentBlock } from "../components/ContentView/contentViewTypes";
import { parseSlideshow } from "../components/Slideshow/slideshowModel";
import { createChemistryAverageMassLecture } from "../components/Slideshow/chemistryAverageMassLecture";
import { createChemistryDemoLecture } from "../components/Slideshow/chemistryDemoLecture";

describe("persistent chemistry demonstration course", () => {
  it("satisfies the portable course validation contract and references hosted Library content", () => {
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
    expect(sections.map(section => section.id)).toContain("atomic-identity-and-isotope-notation");
    const blocks = sections.flatMap(section => section.content as ContentBlock[]);
    const toolIds = blocks.filter(block => block.type === "toolActivity").map(block => block.toolId);
    expect(toolIds).toEqual(["atom-studio"]);
    const structureLecture = sections[0]?.content.find(block => block.type === "slideshow") as ContentBlock | undefined;
    expect(structureLecture).toMatchObject({ presentationRef: "chemistry-atomic-structure-demo-v1", presentationVersion: 1 });
    const structureDocument = parseSlideshow(structureLecture?.presentationDocument);
    expect(structureDocument.slides).toHaveLength(17);
    expect(structureDocument.slides.flatMap(slide => slide.objects).some(object => object.type === "slide-application" && object.applicationId === "atom-studio")).toBe(true);
    expect(structureDocument.slides.flatMap(slide => slide.objects).some(object => object.type === "slide-application" && object.applicationId === "periodic-table")).toBe(true);
    const averageMass = sections.find(section => section.id === "average-atomic-mass");
    const lectureBlock = averageMass?.content.find(block => block.type === "slideshow") as ContentBlock | undefined;
    expect(lectureBlock).toMatchObject({ type: "slideshow", presentationRef: "chemistry-average-atomic-mass-v1", presentationVersion: 1 });
    const massDocument = parseSlideshow(lectureBlock?.presentationDocument);
    expect(massDocument.slides).toHaveLength(13);
    expect(massDocument.slides.flatMap(slide => slide.objects).some(object => object.type === "slide-application" && object.applicationId === "periodic-table")).toBe(true);
    expect(parseSlideshow(lectureBlock?.presentationDocument)).toEqual(createChemistryAverageMassLecture());
    expect(structureDocument).toEqual(createChemistryDemoLecture());
    const quizzes = blocks.filter(block => block.type === "quiz");
    expect(quizzes).toHaveLength(1);
    expect(quizzes[0]?.questionBank).toHaveLength(15);
    const assessment = normalizePayload(quizzes[0] as never);
    expect(assessment).toHaveLength(15);
    expect(areSelectionsCorrect(assessment[11]!.correctAnswers, [0])).toBe(true);
    expect(sections[4]?.sectionType).toBe("assignment");
    expect(sections[4]?.content.some(block => block.type === "quiz")).toBe(false);
    expect(sections[4]?.content).toContainEqual(expect.objectContaining({ type: "toolActivity", toolId: "atom-studio", assistance: "independent" }));
    expect(sections[5]?.sectionType).toBe("assessment");
    expect(courseData.sourceRecords?.[0]?.url).toContain("book=openstax-chemistry-2015");
    expect(courseData.sourceRecords?.[0]?.url).toContain("section=openstax-chemistry-2015-");
    const reviewedRevision = { ...courseData, metadata: { ...courseData.metadata, reviewRevision: 2, reviewNote: "Verified against BYU CHEM 105 curriculum evidence for partial topic alignment." } } as LyciumCourseEntry["data"];
    expect(validateLyciumCourseEntry({ ...entry, data: reviewedRevision }, { requireSources: true })).toEqual({ valid: true, errors: [] });
  });
});
