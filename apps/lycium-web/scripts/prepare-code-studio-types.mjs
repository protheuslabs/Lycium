import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const packageLib = join(appRoot, "node_modules/typescript/lib");
const output = join(appRoot, "public/code-studio/typescript-libs.json");
const names = (await readdir(packageLib)).filter((name) => /^lib\..+\.d\.ts$/.test(name)).sort();
const libraries = Object.fromEntries(await Promise.all(names.map(async (name) => [name, await readFile(join(packageLib, name), "utf8")])));
await mkdir(dirname(output), { recursive: true });
await writeFile(output, JSON.stringify({ version: "5.9.3", libraries }));
console.log(`Prepared ${names.length} TypeScript standard libraries for Code Studio.`);
