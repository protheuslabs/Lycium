import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { projectManagedStorageBudget } from "./managed_storage_budget.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const [manifestPath, baselineArg = "42589601", capArg = "25000000"] = process.argv.slice(2);
if (!manifestPath) throw new Error("Usage: managed_storage_preflight.mjs <manifest.json> [baseline-bytes] [cap-bytes]");
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
const projectedBytes = (manifest.editions ?? []).reduce((total, edition) => {
  const bytes = Number(edition.sourceArtifactBytes);
  if (!Number.isSafeInteger(bytes) || bytes <= 0) {
    throw new Error(`Edition ${edition.id ?? "(unknown)"} is missing verified sourceArtifactBytes`);
  }
  return total + bytes;
}, 0);
if (!projectedBytes) throw new Error("Import manifest contains no document bytes to preflight");

const usageScript = path.join(repoRoot, "scripts/library/storage_usage.mjs");
const usage = spawnSync(
  process.execPath,
  [usageScript, "--bucket=library-public", `--baseline-bytes=${baselineArg}`, `--max-additional-bytes=${capArg}`],
  { encoding: "utf8", env: process.env },
);
if (usage.status !== 0) {
  process.stderr.write(usage.stderr || usage.stdout);
  throw new Error("Could not verify current managed storage usage; refusing import");
}

const result = JSON.parse(usage.stdout);
const budget = projectManagedStorageBudget({
  currentBytes: result.totalBytes,
  projectedBytes,
  baselineBytes: Number(baselineArg),
  maxAdditionalBytes: Number(capArg),
});
process.stdout.write(`${JSON.stringify({
  ...result,
  projectedImportBytes: projectedBytes,
  ...budget,
}, null, 2)}\n`);
