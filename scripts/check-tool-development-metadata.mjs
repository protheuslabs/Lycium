import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const metadataRoot = path.join(root, "docs/tools/metadata");
const registryFiles = [
  ["studio", "apps/lycium-web/src/components/Tools/toolRegistry.ts"],
  ["utility", "apps/lycium-web/src/components/Utilities/utilityRegistry.tsx"],
];
const failures = [];
const entries = [];
const entryPattern = /id:\s*"([^"]+)"\s*,\s*name:\s*"((?:[^"\\]|\\.)*)"\s*,\s*description:\s*"((?:[^"\\]|\\.)*)"\s*,\s*subject:\s*"([^"]+)"\s*,\s*route:\s*"([^"]+)"/gs;

for (const [classification, relativePath] of registryFiles) {
  const source = readFileSync(path.join(root, relativePath), "utf8");
  for (const match of source.matchAll(entryPattern)) {
    const [, id, , , subject, route] = match;
    entries.push({ id, classification, subject, route });
  }
}

const ids = new Set();
const coreMaturityIds = new Set([
  "orvane", "flashcards", "blackboard", "slideshow", "molecule", "practice",
  "task-manager", "mind-concept-map", "notebook", "text-to-speech-reader", "speech-reader",
]);
const maturityValues = new Set(["unassessed", "M0", "M1", "M2", "M3", "M4", "M5"]);
for (const entry of entries) {
  if (ids.has(entry.id)) failures.push(`Duplicate registry id: ${entry.id}`);
  ids.add(entry.id);
  const file = path.join(metadataRoot, `${entry.id}.md`);
  if (!existsSync(file)) {
    failures.push(`Missing metadata file: docs/tools/metadata/${entry.id}.md`);
    continue;
  }
  const text = readFileSync(file, "utf8");
  const fields = Object.fromEntries([...text.matchAll(/^(tool|classification|subject|route):\s*([^\n]+)$/gm)].map(([, key, value]) => [key, value.replace(/^"|"$/g, "")]));
  const maturity = text.match(/^maturity:\s*([^\n]+)$/m)?.[1];
  if (coreMaturityIds.has(entry.id) && !maturityValues.has(maturity)) failures.push(`${entry.id}: core tool maturity is missing or invalid (use unassessed or M0–M5 with a reviewed assessment)`);
  else if (maturity && !maturityValues.has(maturity)) failures.push(`${entry.id}: invalid maturity value ${maturity}`);
  for (const key of ["tool", "classification", "subject", "route"]) {
    if (fields[key] !== entry[key === "tool" ? "id" : key]) failures.push(`${entry.id}: ${key} metadata is ${fields[key] ?? "missing"}, registry has ${entry[key === "tool" ? "id" : key]}`);
  }
  const reviewStatus = text.match(/^review_status: ([a-z-]+)$/m)?.[1];
  const allowedReviewStatuses = new Set([
    "cataloged-implementation-review-pending",
    "reviewed",
    "implementation-in-progress",
    "implementation-audited-partial-browser-review-pending",
    "implementation-and-rendered-review-complete-acoustic-review-pending",
  ]);
  if (!reviewStatus || !allowedReviewStatuses.has(reviewStatus)) failures.push(`${entry.id}: review status is missing or invalid`);
  // The URL floor is a mechanical safeguard, not proof of distinct products,
  // competitive maturity, reference relevance, or permission to reuse code.
  const external = text.match(/^## External references\s*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m)?.[1] ?? "";
  const urls = new Set([...external.matchAll(/\[[^\]]+\]\((https?:\/\/[^)]+)\)/g)].map(match => match[1].replace(/#.*$/, "").replace(/\/$/, "")));
  const profilePath = path.join(root, "docs/tools/quality", `${entry.id}.json`);
  let tier;
  if (existsSync(profilePath)) {
    try { tier = JSON.parse(readFileSync(profilePath, "utf8")).tier; }
    catch { failures.push(`${entry.id}: invalid quality profile JSON`); }
  }
  const tierMinimum = entry.classification === "studio" || tier === "studio" || tier === "flagship-studio" ? 5 : tier === "advanced-utility" ? 3 : 2;
  const override = text.match(/^reference_minimum:\s*(\d+)$/m)?.[1];
  const minimum = override === undefined ? tierMinimum : Number(override);
  if (![2, 3, 5].includes(minimum) || minimum < tierMinimum) failures.push(`${entry.id}: reference_minimum cannot lower tier coverage (${tierMinimum})`);
  if (urls.size < minimum) failures.push(`${entry.id}: ${urls.size}/${minimum} distinct external reference URLs`);
  const lifecycle = text.match(/^lifecycle:\s*([^\n]+)$/m)?.[1];
  const autodev = text.match(/^autodev:\s*([^\n]+)$/m)?.[1];
  if (lifecycle === "deprecated" && autodev !== "frozen") failures.push(`${entry.id}: deprecated tools must exclude routine AutoDev`);
}

if (!existsSync(metadataRoot)) failures.push(`Metadata directory is missing: ${metadataRoot}`);
else {
  const files = readdirSync(metadataRoot).filter(file => file.endsWith(".md") && file !== "README.md").map(file => file.slice(0, -3));
  for (const id of files) if (!ids.has(id)) failures.push(`Orphan metadata file: ${id}.md`);
  const index = readFileSync(path.join(metadataRoot, "README.md"), "utf8");
  for (const { id } of entries) if (!index.includes(`](${id}.md)`)) failures.push(`${id}: missing from metadata index`);
}

if (failures.length) {
  console.error(failures.map(message => `- ${message}`).join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Verified development metadata for ${entries.length} registered tools.`);
}

execFileSync(process.execPath, ["scripts/generate-tool-maturity.mjs", "--check"], { cwd: root, stdio: "inherit" });
