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
    const hits = await repository.searchPublication(edition.id, "iodine mass number");
    const atomicStructure = hits.find(hit => hit.node.id === "louis-section-2-3" && /mass number/.test(hit.passage.text));
    expect(atomicStructure).toBeDefined();
    expect(atomicStructure?.passage.sourcePage).toBeGreaterThan(0);
    const citation = await repository.resolveCitation(atomicStructure!.node.id, atomicStructure!.passage.id);
    expect(citation?.sourceUrl).toBe("https://louis.pressbooks.pub/chemistry1/");
    expect(citation?.license.identifier).toBe("CC-BY-4.0");
    const source = toLyciumSourceRecord(citation!, publication!);
    expect(source.passageId).toBe(atomicStructure?.passage.id);
  });

  it("lazy-loads section text from a Lycium-hosted JSON shard and searches electron configuration", async () => {
    const repository = createStaticLibraryRepository(localFetch);
    const edition = (await repository.listEditions("louis-general-chemistry-science-majors"))[0]!;
    const toc = await repository.getTableOfContents(edition.id);
    const sectionNode = flatten(toc).find(node => node.id === "louis-section-3-4");
    expect(sectionNode).toBeDefined();
    expect(sectionNode?.blocks).toBeUndefined();
    const section = await repository.getSection(sectionNode!.id);
    expect(section?.blocks?.length).toBeGreaterThan(0);
    expect(section?.blocks?.some(block => block.type !== "figure" && block.type !== "table" && /electron configuration/i.test(block.text ?? ""))).toBe(true);
    const atomicSection = await repository.getSection("louis-section-2-3");
    expect(atomicSection?.blocks?.some(block => block.type === "table" && /electron outside nucleus/i.test(block.sourceText ?? ""))).toBe(true);
    const figureAssets = await repository.getRelatedAssets("louis-section-6-3");
    expect(figureAssets).toHaveLength(1);
    expect(figureAssets[0]?.path).toMatch(/^editions\/louis-general-chemistry-2022\/assets\//);
    const matches = await repository.searchPublication(edition.id, "electron configuration orbital");
    expect(matches.some(hit => hit.node.id === "louis-section-3-4")).toBe(true);
  });
});
