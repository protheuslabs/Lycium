import { describe, expect, it, vi } from "vitest";
import { createAssessmentDocument } from "../components/Assessments/assessmentModel";
import { createSlideshowDocument } from "../components/Slideshow/slideshowModel";
import { persistCourseArtifactsForPublication } from "./persistCourseArtifacts";
import type { SupabaseEducationalArtifactRepository } from "./supabaseEducationalArtifactRepository";

const assessmentDocument = () => ({
  ...createAssessmentDocument("A"),
  tasks: [{ id: "task-1", type: "response" as const, title: "Response", instructions: "Explain.", prompt: "Why?", required: true }],
});

function repository(): SupabaseEducationalArtifactRepository {
  return {
    listPublic: vi.fn(), listOwned: vi.fn(),
    get: vi.fn(async (id, revision) => ({ artifact: { id, artifact_type: "assessment" as const, title: "A", description: "", visibility: "public" as const, discoverable: false, source_references: [], metadata: {}, published_revision: revision ?? 2, created_at: "", updated_at: "" }, revision: revision ?? 2, document: assessmentDocument(), source_references: [], metadata: {}, published_at: "", isDraft: false })),
    saveDraft: vi.fn(async () => 0), publish: vi.fn(async () => 2),
  };
}

describe("course artifact publication", () => {
  it("publishes standalone document snapshots and stores only references in the course", async () => {
    const repo = repository(), slideshow = createSlideshowDocument("Lecture"), assessment = { ...assessmentDocument(), title: "Check" };
    const result = await persistCourseArtifactsForPublication({ modules: [{ sections: [{ content: [
      { type: "slideshow", presentationDocument: slideshow },
      { type: "assessmentActivity", assessmentDocument: assessment },
    ] }] }] }, repo, "access-token");
    const blocks = (result.structure.modules as { sections: { content: Record<string, unknown>[] }[] }[])[0]!.sections[0]!.content;
    expect(blocks[0]).toMatchObject({ type: "slideshow", presentationVersion: 2 });
    expect(blocks[0]).toHaveProperty("presentationRef");
    expect(blocks[0]).not.toHaveProperty("presentationDocument");
    expect(blocks[1]).toMatchObject({ type: "assessmentActivity", assessmentVersion: 2 });
    expect(blocks[1]).toHaveProperty("assessmentRef");
    expect(blocks[1]).not.toHaveProperty("assessmentDocument");
    expect(Object.keys(result.artifactDocuments)).toHaveLength(2);
    expect(repo.saveDraft).toHaveBeenCalledTimes(2);
    expect(repo.publish).toHaveBeenCalledTimes(2);
  });

  it("resolves existing reference-only blocks to immutable artifacts for quality review", async () => {
    const repo = repository();
    const result = await persistCourseArtifactsForPublication({ modules: [{ sections: [{ content: [
      { type: "assessmentActivity", assessmentRef: "assessment-1", assessmentVersion: 2 },
    ] }] }] }, repo, "access-token");
    expect(repo.get).toHaveBeenCalledWith("assessment-1", 2, "access-token");
    expect(result.artifactDocuments["assessment-1"]?.type).toBe("assessment");
    expect(result.structure).toEqual({ modules: [{ sections: [{ content: [{ type: "assessmentActivity", assessmentRef: "assessment-1", assessmentVersion: 2 }] }] }] });
  });
});
