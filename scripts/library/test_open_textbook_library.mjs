import assert from "node:assert/strict";
import { classifyOtlLicense, collectOtlCandidates, normalizeOtlBook, probeOtlCandidates } from "./providers/open_textbook_library.mjs";

assert.equal(classifyOtlLicense("Attribution-ShareAlike"), "license_details_required");
assert.equal(classifyOtlLicense("Attribution-NonCommercial-ShareAlike"), "manual_noncommercial_review");
assert.equal(classifyOtlLicense("Attribution-NoDerivs"), "excluded_no_derivatives");
assert.equal(classifyOtlLicense(""), "missing_license");

const normalized = normalizeOtlBook({
  id: 42, title: "Example Text", license: "Attribution", language: "eng",
  contributors: [{ first_name: "Ada", last_name: "Lovelace" }],
  subjects: [{ name: "Computing" }],
  formats: [
    { type: "PDF", url: "https://example.org/book.pdf" },
    { type: "PDF", url: "https://example.org/book" },
    { type: "PDF", url: "http://example.org/insecure.pdf" },
  ],
});
assert.equal(normalized.stablePublicationId, "otl-42");
assert.deepEqual(normalized.authors, ["Ada Lovelace"]);
assert.equal(normalized.formats.length, 2);
assert.equal(normalized.formats[0].delivery, "probe_required");
assert.equal(normalized.formats[1].delivery, "landing_page");
assert.equal(normalized.importEligible, false);

let requested = 0;
const batch = await collectOtlCandidates({
  limit: 2,
  delayMs: 0,
  fetchImpl: async () => {
    requested += 1;
    return new Response(JSON.stringify({ data: [{ id: requested, title: `Book ${requested}`, license: "Attribution", formats: [] }] }), { status: 200 });
  },
});
assert.equal(batch.receivedCount, 2);
assert.equal(requested, 2);

const probed = await probeOtlCandidates({ candidates: [{ ...normalized, licenseVerified: true }] }, {
  verify: async (_url, { requestRange }) => requestRange
    ? { classification: "external_link_only", status: 206, contentRangeExposed: false }
    : { classification: "external_full", status: 200, allowOrigin: "*" },
});
assert.equal(probed.importEligibleCount, 1);
assert.equal(probed.candidates[0].probes.length, 2);
assert.equal(probed.candidates[0].probes[1].mode, "full");

console.log("Open Textbook Library adapter tests passed.");
