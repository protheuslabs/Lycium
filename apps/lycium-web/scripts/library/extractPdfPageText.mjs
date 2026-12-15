import { readFile } from "node:fs/promises";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";

const pdfPath = process.argv[2];
if (!pdfPath) throw new Error("Usage: extractPdfPageText.mjs <pdf-path>");

const data = new Uint8Array(await readFile(pdfPath));
const loadingTask = getDocument({ data, disableWorker: true, useSystemFonts: true });
try {
  const document = await loadingTask.promise;
  const pages = [];
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const text = await page.getTextContent();
    const operators = await page.getOperatorList();
    const imageOperators = new Set([
      OPS.paintImageXObject,
      OPS.paintInlineImageXObject,
      OPS.paintImageMaskXObject,
    ]);
    pages.push({
      text: text.items.map(item => item.str).join(" "),
      textItemCount: text.items.length,
      imageObjectCount: operators.fnArray.filter(operator => imageOperators.has(operator)).length,
      operatorCount: operators.fnArray.length,
    });
    page.cleanup();
  }
  process.stdout.write(JSON.stringify(pages));
} finally {
  await loadingTask.destroy();
}
