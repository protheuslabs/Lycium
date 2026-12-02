import { spawnSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outputPath = path.join(root, "packages/data-access/src/libraryDatabase.types.ts");
const executable = process.platform === "win32" ? "corepack.cmd" : "corepack";
const result = spawnSync(executable, ["pnpm", "exec", "supabase", "gen", "types", "--lang=typescript", "--schema=public"], {
  cwd: root,
  encoding: "utf8",
  env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: "1" },
});
if (result.stdout) process.stdout.write(result.stdout);
if (result.stderr) process.stderr.write(result.stderr);
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(outputPath, result.stdout, "utf8");
console.log(`Generated ${path.relative(root, outputPath)} from the local Supabase database.`);
