import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const importer = path.join(root, "scripts/library/import_to_supabase.mjs");
const cleanEnv = { ...process.env, SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_URL: "", SUPABASE_SECRET_KEY: "", SUPABASE_SERVICE_ROLE_KEY: "" };
function run(args) {
  return spawnSync(process.execPath, [importer, ...args], { cwd: root, env: cleanEnv, encoding: "utf8" });
}

const all = run([]);
assert.equal(all.status, 0, all.stderr || all.stdout);
assert.match(all.stdout, /Validation passed: 2 publication\(s\), 7 edition\(s\)/);
assert.match(all.stdout, /17330 searchable passage\(s\)/);
assert.match(all.stdout, /Dry run only/);

const one = run(["--publication", "macewan-open-textbook-authoring-guide"]);
assert.equal(one.status, 0, one.stderr || one.stdout);
assert.match(one.stdout, /Validation passed: 1 publication\(s\), 3 edition\(s\)/);
assert.match(one.stdout, /3345 searchable passage\(s\)/);
assert.equal(run([]).stdout, all.stdout, "identical dry runs should produce identical validation output");

const missing = run(["--publication", "not-a-real-publication"]);
assert.equal(missing.status, 1);
assert.match(missing.stderr, /Publication not found/);

const tempRoot = await mkdtemp(path.join(os.tmpdir(), "lycium-library-import-"));
try {
  const manifestPath = path.join(tempRoot, "manifest.json");
  await writeFile(manifestPath, JSON.stringify({ contractVersion: "library-v1", publications: [{ id: "incomplete", title: "Missing status" }], editions: [] }));
  const invalid = run(["--manifest", manifestPath, "--data-root", tempRoot]);
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /status must explicitly be draft, published, or restricted/);
  assert.match(invalid.stderr, /no editions are linked/);

  const fixtureLicense = { identifier: "CC-BY-4.0", name: "CC BY 4.0", attribution: "Fixture source" };
  const fixtureManifest = {
    contractVersion: "library-v1",
    publications: [{ id: "fixture-book", title: "Fixture Book", authors: ["A. Author"], editors: [], publisher: "Fixture Press", subjects: ["Chemistry"], tags: [], language: "en", sourceUrl: "https://example.test/book", license: fixtureLicense, editionIds: ["fixture-edition-a", "fixture-edition-b"], status: "published" }],
    editions: ["a", "b"].map(suffix => ({
      id: `fixture-edition-${suffix}`, publicationId: "fixture-book", version: "1", sourceUrl: "https://example.test/book",
      sourceArtifactSha256: "a".repeat(64), content: [{ id: `chapter-${suffix}`, title: "Chapter", kind: "chapter", blocks: [] }],
      passages: [{ id: `passage-${suffix}`, contentNodeId: `chapter-${suffix}`, stableAnchor: "chapter", text: "A source page remains attached.", sourcePage: 7, sourceUrl: "https://example.test/book", attribution: "Fixture source", license: fixtureLicense }],
    })),
  };
  const multiEditionPath = path.join(tempRoot, "multi-edition.json");
  await writeFile(multiEditionPath, JSON.stringify(fixtureManifest));
  const multiEdition = run(["--manifest", multiEditionPath, "--data-root", tempRoot]);
  assert.equal(multiEdition.status, 0, multiEdition.stderr || multiEdition.stdout);
  assert.match(multiEdition.stdout, /Validation passed: 1 publication\(s\), 2 edition\(s\), 2 node\(s\), 2 searchable passage\(s\)/);
  assert.equal(run(["--manifest", multiEditionPath, "--data-root", tempRoot]).stdout, multiEdition.stdout);

  const reviewRequiredManifest = structuredClone(fixtureManifest);
  reviewRequiredManifest.editions[0].extractionQualityReport = { status: "review-required" };
  const reviewRequiredPath = path.join(tempRoot, "review-required.json");
  await writeFile(reviewRequiredPath, JSON.stringify(reviewRequiredManifest));
  const reviewRequiredDryRun = run(["--manifest", reviewRequiredPath, "--data-root", tempRoot, "--content-only", "--publication", "fixture-book"]);
  assert.equal(reviewRequiredDryRun.status, 0, reviewRequiredDryRun.stderr || reviewRequiredDryRun.stdout);
  assert.match(reviewRequiredDryRun.stdout, /review-required quality evidence/);
  const reviewRequiredApply = run(["--manifest", reviewRequiredPath, "--data-root", tempRoot, "--content-only", "--publication", "fixture-book", "--apply"]);
  assert.equal(reviewRequiredApply.status, 1);
  assert.match(reviewRequiredApply.stderr, /review-required quality evidence and cannot be applied as published/);
  assert.doesNotMatch(reviewRequiredApply.stderr, /Set SUPABASE_URL/);
} finally {
  await rm(tempRoot, { recursive: true, force: true });
}

console.log("Supabase Library importer validation tests passed.");
