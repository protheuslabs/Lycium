import { describe, expect, it } from "vitest";
import type { LibraryEdition, LibraryPublication } from "@lycium/contracts";
import { publicationCoverAsset } from "./libraryEditionOptions";

describe("publication cover lookup", () => {
  it("resolves only the explicitly registered cover from a published revision of the same publication", () => {
    const publication = { id: "p", coverAssetId: "cover" } as LibraryPublication;
    const cover = { id: "cover", path: "cover.jpg" };
    const editions = [
      { publicationId: "other", status: "published", assets: [cover] },
      { publicationId: "p", status: "draft", assets: [cover] },
      { publicationId: "p", status: "published", assets: [] },
      { publicationId: "p", status: "published", assets: [cover] },
    ] as LibraryEdition[];
    expect(publicationCoverAsset(publication, editions)).toBe(cover);
    expect(publicationCoverAsset(publication, editions.slice(0, 3))).toBeUndefined();
    expect(publicationCoverAsset({ ...publication, coverAssetId: undefined }, editions)).toBeUndefined();
  });
});
