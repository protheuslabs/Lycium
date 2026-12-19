import { copyFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const packageLib = join(appRoot, "node_modules/typescript/lib");
const output = join(appRoot, "public/code-studio/typescript-libs.json");
const workerOutput = join(appRoot, "public/code-studio/typecheck-worker.js");
const workerEntry = join(appRoot, "src/components/Utilities/codeStudioTypecheck.worker.ts");
const names = (await readdir(packageLib)).filter((name) => /^lib\..+\.d\.ts$/.test(name)).sort();
const libraries = Object.fromEntries(await Promise.all(names.map(async (name) => [name, await readFile(join(packageLib, name), "utf8")])));
await mkdir(dirname(output), { recursive: true });
await writeFile(output, JSON.stringify({ version: "5.9.3", libraries }));
await build({ entryPoints: [workerEntry], outfile: workerOutput, bundle: true, format: "iife", platform: "browser", target: "es2022", minify: true });
console.log(`Prepared ${names.length} TypeScript standard libraries and the Code Studio language worker.`);

await copyFile(join(appRoot, "node_modules/lightningcss-wasm/lightningcss_node.wasm"), join(appRoot, "public/code-studio/lightningcss.wasm"));
