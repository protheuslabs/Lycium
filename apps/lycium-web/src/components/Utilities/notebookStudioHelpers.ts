import { createCell, createNotebook, type NotebookCell, type NotebookDocument, type NotebookOutput, type NotebookCellType } from "./notebookModel";

export const LEGACY_STORAGE_KEY = "lycium-notebook-studio-documents-v1";

const DEFAULT_PYTHON_NOTEBOOK: Array<[NotebookCellType, string]> = [
  ["markdown", "# Explore a reproducible dataset\n\nThis notebook combines Python, explanatory Markdown, tabular analysis, and a plot. Run the cells in order. The Python runtime and scientific packages download only when you first run code.\n\nThe sample models measurements from a normal distribution, $X \\sim \\mathcal{N}(100, 15^2)$."],
  ["code", "import numpy as np\nrng = np.random.default_rng(42)\ndata = rng.normal(100, 15, 1000)"],
  ["code", "import pandas as pd\ndf = pd.DataFrame({\"value\": data})\ndf.describe()"],
  ["code", "import matplotlib.pyplot as plt\nplt.hist(df[\"value\"], bins=20)\nplt.title(\"Distribution of sampled values\")\nplt.xlabel(\"Value\")\nplt.ylabel(\"Frequency\")\nplt.show()"],
];

export function createDefaultNotebook(): NotebookDocument {
  const notebook = createNotebook("Scientific data analysis", "python");
  notebook.cells = DEFAULT_PYTHON_NOTEBOOK.map(([type, source]) => createCell(type, source));
  return notebook;
}

export function outputText(output: NotebookOutput): string {
  if (output.output_type === "stream") return typeof output.text === "string" ? output.text : output.text.join("");
  if (output.output_type === "error") return `${output.ename}: ${output.evalue}\n${output.traceback.join("\n")}`;
  if (output.output_type === "unsupported") return JSON.stringify(output.original, null, 2);
  const plain = output.data["text/plain"];
  if (typeof plain === "string") return plain;
  if (Array.isArray(plain)) return plain.join("");
  return JSON.stringify(output.data, null, 2);
}

export function makeErrorOutput(error: unknown): NotebookOutput {
  const message = error instanceof Error ? error.message : String(error);
  return { output_type: "error", ename: "NotebookError", evalue: message.slice(0, 4000), traceback: [] };
}

export function cellWithOutputs(cell: NotebookCell, outputs: NotebookOutput[], executionCount: number): NotebookCell {
  return {
    ...cell,
    execution_count: executionCount,
    outputs: outputs.map(output => output.output_type === "execute_result" ? { ...output, execution_count: executionCount } : output),
  };
}

export function cleanFileName(value: string): string {
  return value.replace(/[\\/\0]/g, "_").trim().slice(0, 120) || "data-file";
}

export function notebookExportName(title: string): string {
  const stem = title.normalize("NFC").replace(/[^\p{L}\p{N}\p{M}]+/gu, "-").replace(/^-+|-+$/g, "").toLowerCase();
  return `${Array.from(stem).slice(0, 80).join("").replace(/-+$/, "") || "notebook"}.ipynb`;
}
