import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const directory = join(root, "docs/tools/metadata");
const output = join(root, "apps/lycium-web/src/generated/toolMaturity.json");
const entries = {};
for (const file of readdirSync(directory).filter(file => file.endsWith(".md") && file !== "README.md").sort()) {
  const text = readFileSync(join(directory, file), "utf8");
  const front = text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
  const field = key => front.match(new RegExp(`^${key}:\\s*([^\\n]+)$`, "m"))?.[1]?.trim().replace(/^"|"$/g, "");
  const id = field("tool");
  const maturity = field("maturity") ?? "unassessed";
  if (!id || !/^(unassessed|M[0-5])$/.test(maturity)) continue;
  entries[id] = {
    maturity, reviewDate: field("last_substantive_review") ?? null, priority: field("priority") ?? null,
    ...(field("lifecycle") ? { lifecycle: field("lifecycle") } : {}),
    ...(field("autodev") ? { autodev: field("autodev") } : {}),
    ...(field("improvement_disposition") ? { disposition: field("improvement_disposition") } : {}),
    ...(field("successor") ? { successor: field("successor") } : {}),
  };
}
const serialized = JSON.stringify(entries, null, 2) + "\n";
if (process.argv.includes("--check")) {
  if (readFileSync(output, "utf8") !== serialized) { console.error("Tool maturity snapshot is stale. Run node scripts/generate-tool-maturity.mjs"); process.exit(1); }
} else writeFileSync(output, serialized);
