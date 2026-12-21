import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { createCoverAsset, parseArgs } from "./extract_pdf_cover.mjs";

test("cover asset keeps exact edition identity and separate cover-rights evidence", () => {
  const { assetId, asset } = createCoverAsset({
    publication: { id: "book-a", title: "Book A" },
    edition: { id: "edition-2", version: "2nd edition" },
    page: 3,
    coverPath: path.resolve("apps/lycium-web/public/library-covers/cover-edition-2.jpg"),
    coverSha256: "a".repeat(64),
    sourcePdfSha256: "b".repeat(64),
    rightsEvidence: "https://publisher.example/rights",
    rightsNote: "The cover is explicitly included under the edition license.",
    licenseName: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    attribution: "Author, Book A, CC BY 4.0.",
  });

  assert.equal(assetId, "cover-edition-2");
  assert.equal(asset.id, assetId);
  assert.equal(asset.mediaType, "image/jpeg");
  assert.equal(asset.license.evidenceUrl, "https://publisher.example/rights");
  assert.equal(asset.license.evidenceType, "Cover-specific rights review");
  assert.match(asset.caption, /page 3 of edition 2nd edition/);
  assert.match(asset.caption, new RegExp("b".repeat(64)));
});

test("CLI requires a cover-specific rights record and positive source page", () => {
  assert.throws(() => parseArgs(["--manifest", "batch.json"]), /Missing required option --publication/);
  assert.throws(() => parseArgs([
    "--manifest", "batch.json", "--publication", "book", "--edition", "edition", "--pdf", "book.pdf",
    "--rights-evidence", "https://example.org/license", "--rights-note", "reviewed", "--license", "CC BY 4.0", "--attribution", "Author",
    "--page", "0",
  ]), /positive 1-based integer/);
});
