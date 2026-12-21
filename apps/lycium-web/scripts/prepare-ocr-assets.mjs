import { createRequire } from "node:module";
import { copyFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const require = createRequire(join(root, "package.json"));
const tesseract = createRequire(require.resolve("tesseract.js/package.json"));
const core = dirname(tesseract.resolve("tesseract.js-core/package.json"));
const language = dirname(require.resolve("@tesseract.js-data/eng/package.json"));
const target = join(root, "public", "ocr-runtime");
await mkdir(target, { recursive: true });
await Promise.all([
  copyFile(join(dirname(require.resolve("tesseract.js/package.json")), "dist", "worker.min.js"), join(target, "worker.min.js")),
  ...["tesseract-core-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js"].map(name => copyFile(join(core, name), join(target, name))),
  copyFile(join(language, "4.0.0_best_int", "eng.traineddata.gz"), join(target, "eng.traineddata.gz")),
]);
