import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { createStaticLibraryRepository, toLyciumSourceRecord } from "./libraryRepository";

const dataRoot = join(process.cwd(), "public/library-data");
const flatten = (nodes: import("@lycium/contracts").LibraryContentNode[]): import("@lycium/contracts").LibraryContentNode[] => nodes.flatMap(node => [node, ...flatten(node.children ?? [])]);
const localFetch: typeof fetch = vi.fn(async input => {
  const url = new URL(String(input), "http://localhost");
  const relative = url.pathname.slice(url.pathname.indexOf("/library-data/") + "/library-data/".length);
  try { return new Response(await readFile(join(dataRoot, relative), "utf8"), { status: 200, headers: { "content-type": "application/json" } }); }
  catch { return new Response("not found", { status: 404 }); }
});

describe("static Lycium Library repository", () => {
  it("loads the local textbook, searches real passages, and resolves page citations", async () => {
    const repository = createStaticLibraryRepository(localFetch);
    const publication = await repository.getPublication("louis-general-chemistry-science-majors");
    expect(publication?.title).toBe("General Chemistry");
    const edition = (await repository.listEditions(publication!.id))[0]!;
    expect(edition.importReport.passageCount).toBeGreaterThan(1000);
    expect(edition.originalDocumentPath).toBeUndefined();
    const hits = await repository.searchPublication(edition.id, "iodine mass number");
    const atomicStructure = hits.find(hit => hit.node.title.startsWith("2.3 ") && /mass number/.test(hit.passage.text));
    expect(atomicStructure).toBeDefined();
    expect(atomicStructure?.passage.sourcePage).toBeGreaterThan(0);
    const citation = await repository.resolveCitation(atomicStructure!.node.id, atomicStructure!.passage.id);
    expect(citation?.sourceUrl).toBe("https://louis.pressbooks.pub/chemistry1/");
    expect(citation?.license.identifier).toBe("CC-BY-4.0");
    const source = toLyciumSourceRecord(citation!, publication!);
    expect(source.passageId).toBe(atomicStructure?.passage.id);
  });

  it("loads the current published production catalog as an offline preview without importing book binaries", async () => {
    const repository = createStaticLibraryRepository(localFetch, "catalog-preview.json");
    const publications = await repository.listPublications();
    expect(publications).toHaveLength(63);
    expect(publications.every(publication => publication.status === "published")).toBe(true);
    const editions = await repository.listEditionsForPublications(publications.map(publication => publication.id));
    expect(Object.keys(editions)).toHaveLength(63);
    expect(Object.values(editions).every(records => records.length === 1 && records[0]?.content.length === 0)).toBe(true);
    expect(publications.some(publication => publication.coverAssetId)).toBe(true);
  });

  it("lazy-loads section text from a Lycium-hosted JSON shard and searches electron configuration", async () => {
    const repository = createStaticLibraryRepository(localFetch);
    const edition = (await repository.listEditions("louis-general-chemistry-science-majors"))[0]!;
    const toc = await repository.getTableOfContents(edition.id);
    const sectionNode = flatten(toc).find(node => node.title.startsWith("3.4 "));
    expect(sectionNode).toBeDefined();
    expect(sectionNode?.blocks).toBeUndefined();
    const section = await repository.getSection(sectionNode!.id);
    expect(section?.blocks?.length).toBeGreaterThan(0);
    expect(section?.blocks?.some(block => block.type !== "figure" && block.type !== "table" && /electron configuration/i.test(block.text ?? ""))).toBe(true);
    const atomicSectionNode = flatten(toc).find(node => node.title.startsWith("2.3 "))!;
    const atomicSection = await repository.getSection(atomicSectionNode.id);
    expect(atomicSection?.blocks?.some(block => block.withheld && JSON.stringify(block).includes("Table 2.3 omitted"))).toBe(true);
    const withheldIodine = atomicSection?.blocks?.find(block => block.withheld && JSON.stringify(block).includes("Figure 2.14"));
    expect((withheldIodine as { type: string; text?: string } | undefined)?.text).toBe("Figure 2.14 omitted.");
    const learningObjectives = await repository.getSection("louis-section-6-2");
    const objectiveBlock = learningObjectives?.blocks?.find(block => block.type === "learning-objectives");
    expect((objectiveBlock as { items?: string[] } | undefined)?.items?.length).toBeGreaterThan(1);
    const figureNodeId = edition.assets[0]?.contentNodeId;
    const figureAssets = await repository.getRelatedAssets(figureNodeId!);
    expect(figureAssets.length).toBeGreaterThan(0);
    expect(figureAssets[0]?.path).toMatch(new RegExp(`^editions/${edition.id}/assets/`));
    const matches = await repository.searchPublication(edition.id, "electron configuration orbital");
    expect(matches.some(hit => hit.node.title.startsWith("3.4 "))).toBe(true);
  });

  it("lists the newest PDF edition first while preserving prior citation targets", async () => {
    const repository = createStaticLibraryRepository(localFetch);
    const editions = await repository.listEditions("louis-general-chemistry-science-majors");
    expect(editions.length).toBeGreaterThanOrEqual(2);
    expect(editions[0]?.id).toMatch(/^louis-general-chemistry-2022-[a-f0-9]{64}-r4$/);
    const oldSection = await repository.getSection("louis-section-2-3");
    expect(oldSection?.title).toBe("2.3 Atomic Structure and Symbolism");
    const oldPassage = await repository.searchPublication("louis-general-chemistry-2022", "iodine mass number");
    expect(oldPassage.length).toBeGreaterThan(0);
    expect(await repository.getPassage(oldPassage[0]!.passage.id)).toEqual(oldPassage[0]?.passage);
  });

  it("searches current editions by default and allows explicit historical search", async () => {
    const repository = createStaticLibraryRepository(localFetch);
    const publications = await repository.listEditions("louis-general-chemistry-science-majors");
    const latest = publications[0]!;
    const currentResults = await repository.searchLibrary("termine", { publicationId: latest.publicationId });
    expect(currentResults.every(hit => hit.edition.id === latest.id)).toBe(true);
    const historicalResults = await repository.searchLibrary("termine", { publicationId: latest.publicationId, includeHistorical: true });
    expect(historicalResults.some(hit => hit.edition.id !== latest.id)).toBe(true);
  });

  it("loads and searches a distinct Pressbooks EPUB entirely through the same local repository contract", async () => {
    const repository = createStaticLibraryRepository(localFetch);
    const publications = await repository.listPublications();
    const publication = publications.find(item => item.id === "macewan-open-textbook-authoring-guide");
    expect(publication?.title).toBe("MacEwan Open Textbook Authoring Guide");
    const edition = (await repository.listEditions(publication!.id))[0]!;
    expect(edition.importReport.status).toBe("needs-review");
    expect(edition.importReport.passageCount).toBeGreaterThan(1000);
    const hits = await repository.searchPublication(edition.id, "Creative Commons Attribution");
    expect(hits[0]?.node.id).toMatch(/^node-[a-f0-9]{32}$/);
    const section = await repository.getSection(hits[0]!.node.id);
    expect(section?.blocks?.some(block => ["paragraph", "heading", "equation"].includes(block.type) && (block as { html?: string }).html?.includes("MacEwan University Library"))).toBe(true);
    expect(hits[0]?.passage.sourceUrl).toBe("https://openbooks.macewan.ca/authorsguide/");
  });
});
