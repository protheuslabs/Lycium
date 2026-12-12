import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const qualityRoot = path.join(root, "docs/tools/quality");
const registryFiles = [
  "apps/lycium-web/src/components/Tools/toolRegistry.ts",
  "apps/lycium-web/src/components/Utilities/utilityRegistry.tsx",
];
const entryPattern = /id:\s*"([^"]+)"\s*,\s*name:\s*"((?:[^"\\]|\\.)*)"\s*,\s*description:\s*"((?:[^"\\]|\\.)*)"\s*,\s*subject:\s*"([^"]+)"\s*,\s*route:\s*"([^"]+)"/gs;

const VALID_TIERS = new Set(["simple-utility", "advanced-utility", "studio", "flagship-studio"]);
const VALID_STATUS = new Set(["unevaluated", "evaluated", "stale"]);
const VALID_CONFIDENCE = new Set(["low", "medium", "high"]);
const VALID_SEVERITY = new Set(["low", "medium", "high", "critical"]);
const VALID_EFFORT = new Set(["xs", "s", "m", "l", "xl"]);
const VALID_FINDING_STATUS = new Set(["open", "resolved", "deferred", "rejected"]);
const DIMENSIONS = [
  "functionality",
  "competitive_parity",
  "visual_design",
  "usability",
  "reliability",
  "performance",
  "accessibility",
  "responsiveness",
  "interoperability",
  "agent_compatibility",
];

const ids = new Set();
for (const rel of registryFiles) {
  const src = readFileSync(path.join(root, rel), "utf8");
  for (const match of src.matchAll(entryPattern)) {
    ids.add(match[1]);
  }
}

const failures = [];

function validateSnapshot(snap, label, toolId) {
  for (const field of ["evaluatedAt", "evaluator", "confidence", "rubricVersion", "commitSha", "overallScore", "dimensions"]) {
    if (!(field in snap)) failures.push(`${toolId}: ${label}.${field} is missing`);
  }
  if (!VALID_CONFIDENCE.has(snap.confidence)) failures.push(`${toolId}: ${label}.confidence invalid (${snap.confidence})`);
  if (snap.overallScore !== null && (typeof snap.overallScore !== "number" || snap.overallScore < 0 || snap.overallScore > 100)) {
    failures.push(`${toolId}: ${label}.overallScore must be null or 0..100`);
  }
  if (!snap.dimensions || typeof snap.dimensions !== "object") {
    failures.push(`${toolId}: ${label}.dimensions must be an object`);
    return;
  }
  for (const dim of DIMENSIONS) {
    const d = snap.dimensions[dim];
    if (!d || typeof d !== "object") {
      failures.push(`${toolId}: ${label}.dimensions.${dim} missing`);
      continue;
    }
    if (typeof d.applicable !== "boolean") failures.push(`${toolId}: ${label}.dimensions.${dim}.applicable must be boolean`);
    if (typeof d.weight !== "number" || d.weight < 0) failures.push(`${toolId}: ${label}.dimensions.${dim}.weight must be >= 0`);
    if (d.score !== null && (typeof d.score !== "number" || d.score < 0 || d.score > 100)) {
      failures.push(`${toolId}: ${label}.dimensions.${dim}.score must be null or 0..100`);
    }
    if (!Array.isArray(d.evidence)) failures.push(`${toolId}: ${label}.dimensions.${dim}.evidence must be an array`);
  }
}

for (const id of ids) {
  const file = path.join(qualityRoot, `${id}.json`);
  if (!existsSync(file)) {
    failures.push(`Missing quality profile: docs/tools/quality/${id}.json`);
    continue;
  }
  let profile;
  try {
    profile = JSON.parse(readFileSync(file, "utf8"));
  } catch (err) {
    failures.push(`${id}.json: invalid JSON (${err.message})`);
    continue;
  }
  if (profile.schemaVersion !== "1.0.0") failures.push(`${id}: schemaVersion must be "1.0.0"`);
  if (profile.toolId !== id) failures.push(`${id}: toolId mismatch (${profile.toolId})`);
  if (!VALID_TIERS.has(profile.tier)) failures.push(`${id}: invalid tier (${profile.tier})`);
  if (!VALID_STATUS.has(profile.status)) failures.push(`${id}: invalid status (${profile.status})`);
  if (!profile.referenceDoc || !existsSync(path.join(root, profile.referenceDoc))) {
    failures.push(`${id}: referenceDoc missing or does not exist (${profile.referenceDoc})`);
  }
  if (profile.current !== null) {
    if (typeof profile.current !== "object") failures.push(`${id}: current must be object or null`);
    else validateSnapshot(profile.current, "current", id);
  }
  if (!Array.isArray(profile.findings)) failures.push(`${id}: findings must be an array`);
  else {
    const findingIds = new Set();
    for (const f of profile.findings) {
      if (!f.id || findingIds.has(f.id)) failures.push(`${id}: duplicate or missing finding id (${f.id})`);
      findingIds.add(f.id);
      if (!VALID_SEVERITY.has(f.severity)) failures.push(`${id}: invalid finding severity (${f.severity})`);
      if (!VALID_EFFORT.has(f.effort)) failures.push(`${id}: invalid finding effort (${f.effort})`);
      if (!VALID_FINDING_STATUS.has(f.status)) failures.push(`${id}: invalid finding status (${f.status})`);
      if (!Array.isArray(f.affectedDimensions) || f.affectedDimensions.some(d => !DIMENSIONS.includes(d))) {
        failures.push(`${id}: invalid finding affectedDimensions`);
      }
    }
  }
  if (!Array.isArray(profile.history)) failures.push(`${id}: history must be an array`);
  else profile.history.forEach((snap, idx) => validateSnapshot(snap, `history[${idx}]`, id));
}

if (existsSync(qualityRoot)) {
  for (const file of readdirSync(qualityRoot)) {
    if (!file.endsWith(".json") || file === "schema.json") continue;
    const id = file.slice(0, -5);
    if (!ids.has(id)) failures.push(`Orphan quality profile: ${file}`);
  }
}

if (failures.length) {
  console.error(failures.map(m => `- ${m}`).join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Verified quality profiles for ${ids.size} registered tools.`);
}
