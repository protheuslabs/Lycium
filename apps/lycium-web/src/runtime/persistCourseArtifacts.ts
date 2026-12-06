import { parseAssessmentDocument } from "../components/Assessments/assessmentModel";
import { parseSlideshow, type SlideshowDocument } from "../components/Slideshow/slideshowModel";
import type { AssessmentDocument } from "../components/Assessments/assessmentModel";
import type { SupabaseEducationalArtifactRepository } from "./supabaseEducationalArtifactRepository";

type ArtifactDocument = { type: "assessment" | "slideshow"; document: unknown };

/** Persist embedded document snapshots before course publication and replace them with immutable references. */
export async function persistCourseArtifactsForPublication(
  structure: Record<string, unknown>,
  repository: SupabaseEducationalArtifactRepository,
  accessToken: string,
): Promise<{ structure: Record<string, unknown>; artifactDocuments: Record<string, ArtifactDocument> }> {
  const artifactDocuments: Record<string, ArtifactDocument> = {};
  const seen = new Map<string, { id: string; revision: number; document: unknown }>();

  const visit = async (value: unknown): Promise<unknown> => {
    if (Array.isArray(value)) return Promise.all(value.map(visit));
    if (!value || typeof value !== "object") return value;
    const source = value as Record<string, unknown>;
    const next: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(source)) next[key] = await visit(item);

    for (const kind of ["slideshow", "assessment"] as const) {
      const snapshotKey = kind === "slideshow" ? "presentationDocument" : "assessmentDocument";
      const referenceKey = kind === "slideshow" ? "presentationRef" : "assessmentRef";
      const revisionKey = kind === "slideshow" ? "presentationVersion" : "assessmentVersion";
      let documentValue = source[snapshotKey];
      let id = typeof source[referenceKey] === "string" ? source[referenceKey] as string : "";
      let revision = Number(source[revisionKey]);
      const sourceReferences = [
        ...(Array.isArray(source.sourceReferences) ? source.sourceReferences : []),
        ...(Array.isArray(source.sourceIds) ? source.sourceIds.filter((item): item is string => typeof item === "string").map(id => ({ sourceId: id })) : []),
      ];
      if (documentValue !== undefined && documentValue !== null) {
        const parsed = kind === "slideshow"
          ? parseSlideshow(documentValue)
          : parseAssessmentDocument(documentValue);
        const contentKey = `${kind}:${JSON.stringify(parsed)}`;
        const duplicate = seen.get(contentKey);
        if (duplicate) ({ id, revision, document: documentValue } = duplicate);
        else {
          id = crypto.randomUUID();
          const withId = { ...parsed, id };
          const normalized = kind === "slideshow" ? parseSlideshow(withId) : parseAssessmentDocument(withId);
          if (kind === "slideshow") {
            sourceReferences.push(...((normalized as SlideshowDocument).sourceReferences ?? []));
            sourceReferences.push(...(normalized as SlideshowDocument).courseAssociation.resourceIds.map(sourceId => ({ sourceId })));
          }
          const uniqueSourceReferences = [...new Map(sourceReferences.map(reference => [JSON.stringify(reference), reference])).values()];
          const description = kind === "assessment" ? (normalized as AssessmentDocument).description : "";
          await repository.saveDraft({ id, type: kind, title: normalized.title, description: description ?? "", document: normalized, sourceReferences: uniqueSourceReferences }, accessToken);
          revision = await repository.publish(id, "public", accessToken);
          documentValue = kind === "assessment" ? { ...normalized, revision } : normalized;
          seen.set(contentKey, { id, revision, document: documentValue });
        }
      } else if (id) {
        const saved = await repository.get(id, Number.isInteger(revision) && revision > 0 ? revision : undefined, accessToken);
        if (!saved || saved.isDraft) throw new Error(`The referenced ${kind} “${id}” has no published revision.`);
        revision = saved.revision;
        documentValue = kind === "assessment"
          ? parseAssessmentDocument({ ...(saved.document as object), revision })
          : parseSlideshow(saved.document);
      }

      if (documentValue !== undefined && id && Number.isInteger(revision) && revision > 0) {
        next[referenceKey] = id;
        next[revisionKey] = revision;
        delete next[snapshotKey];
        artifactDocuments[id] = { type: kind, document: documentValue };
      }
    }
    return next;
  };

  return {
    structure: await visit(structure) as Record<string, unknown>,
    artifactDocuments,
  };
}
