import type { Section, SourceRecord } from "./contentViewTypes";

export type CourseSourceIndex = Map<string, number>;

export function buildCourseSourceIndex(sources: SourceRecord[]): CourseSourceIndex {
  const sourceIndex: CourseSourceIndex = new Map();

  for (const source of sources) {
    if (source.id && !sourceIndex.has(source.id)) {
      sourceIndex.set(source.id, sourceIndex.size + 1);
    }
  }

  return sourceIndex;
}

export function sourceCitationNumber(sourceId: string | undefined, courseSourceIndex: CourseSourceIndex) {
  if (!sourceId) {
    return null;
  }

  return courseSourceIndex.get(sourceId) ?? null;
}

export function isExternalSourceUrl(url: string | undefined) {
  return /^https?:\/\//i.test(url ?? "");
}

export function sourceRecordMeta(source: SourceRecord) {
  const filename = source.filename && source.filename !== source.title ? source.filename : "";
  return [source.author, source.publisher, filename, source.mimeType || source.type].filter(Boolean).join(" | ");
}

export type CourseBibliographyEntry = { id: string; publicationId?: string; editionId?: string; title: string; records: SourceRecord[] };

export function groupCourseBibliography(sources: SourceRecord[]): CourseBibliographyEntry[] {
  const groups = new Map<string, CourseBibliographyEntry>();
  for (const source of sources) {
    const citation = source.citation ?? {};
    const publicationId = source.publicationId ?? (typeof citation.publicationId === "string" ? citation.publicationId : undefined);
    const editionId = source.editionId ?? (typeof citation.editionId === "string" ? citation.editionId : undefined);
    const stable = publicationId && editionId ? `${publicationId}\u0000${editionId}` : undefined;
    const key = stable ?? `source:${source.id}`;
    const existing = groups.get(key);
    if (existing) {
      existing.records.push(source);
      continue;
    }
    const citationTitle = typeof citation.publicationTitle === "string" ? citation.publicationTitle : undefined;
    groups.set(key, { id: key, publicationId, editionId, title: citationTitle || source.title, records: [source] });
  }
  return [...groups.values()];
}

export function getSourcesByIds(sourceIds: string[] | undefined, sources: SourceRecord[], courseSourceIndex?: CourseSourceIndex) {
  if (!Array.isArray(sourceIds) || sourceIds.length === 0) {
    return [];
  }

  const sourceMap = new Map(sources.map((source) => [source.id, source]));
  const sourceIdSet = new Set<string>();

  for (const sourceId of sourceIds) {
    if (sourceId) {
      sourceIdSet.add(sourceId);
    }
  }

  return Array.from(sourceIdSet)
    .map((sourceId) => sourceMap.get(sourceId))
    .filter((source): source is SourceRecord => Boolean(source))
    .sort((first, second) => {
      if (!courseSourceIndex) {
        return 0;
      }

      return (courseSourceIndex.get(first.id) ?? Number.MAX_SAFE_INTEGER) - (courseSourceIndex.get(second.id) ?? Number.MAX_SAFE_INTEGER);
    });
}

export function getSectionSources(section: Section, sources: SourceRecord[], courseSourceIndex: CourseSourceIndex) {
  if (section.pageType === "apply" || ["assessment", "quiz", "project"].includes((section.sectionType ?? "").toLowerCase())) {
    return [];
  }

  const sourceIds = new Set(section.sourceIds ?? []);

  for (const block of section.content) {
    for (const sourceId of block.sourceIds ?? []) {
      sourceIds.add(sourceId);
    }
  }

  return getSourcesByIds(Array.from(sourceIds), sources, courseSourceIndex);
}
