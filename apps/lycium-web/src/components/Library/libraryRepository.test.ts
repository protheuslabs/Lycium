import { describe, expect, it } from "vitest";
import { libraryRepository, toLyciumSourceRecord } from "./libraryRepository";

describe("static Library repository", () => {
  it("finds stable outline references and resolves them as course source records", async () => {
    const hits = await libraryRepository.searchLibrary("atomic structure");
    const section = hits.find(hit => hit.node.id === "gc-atomic-structure-2-3");
    expect(section?.node.title).toBe("Atomic Structure and Symbolism (2.3)");
    const citation = await libraryRepository.resolveCitation("gc-atomic-structure-2-3");
    expect(citation?.sourceUrl).toBe("https://louis.pressbooks.pub/chemistry1/chapter/atomic-structure-and-symbolism-2-3/");
    expect(citation?.license.identifier).toBe("CC-BY-4.0");
    const source = toLyciumSourceRecord(citation!);
    expect(source.id).toBe("library:louis-general-chemistry-science-majors:louis-general-chemistry-2022:gc-atomic-structure-2-3");
    expect(source.url).toBe(citation?.sourceUrl);
  });

  it("finds electron configurations in the verified outline and returns no fabricated passages", async () => {
    const publication = await libraryRepository.getPublication("louis-general-chemistry-science-majors");
    const edition = (await libraryRepository.listEditions(publication!.id))[0]!;
    const hits = await libraryRepository.searchPublication(edition.id, "electron configuration");
    expect(hits.some(hit => hit.node.id === "gc-electron-configurations-3-4")).toBe(true);
    expect(await libraryRepository.getPassage("not-imported")).toBeNull();
    expect(await libraryRepository.getRelatedAssets("gc-electron-configurations-3-4")).toEqual([]);
  });
});
