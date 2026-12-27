export type NotebookLanguage = "python" | "javascript";
export type NotebookCellType = "code" | "markdown" | "raw";

export type NotebookMimeBundle = Record<string, unknown>;
export type NotebookOutput =
  | { output_type: "stream"; name: "stdout" | "stderr"; text: string | string[] }
  | { output_type: "display_data"; data: NotebookMimeBundle; metadata: Record<string, unknown> }
  | { output_type: "execute_result"; data: NotebookMimeBundle; metadata: Record<string, unknown>; execution_count: number | null }
  | { output_type: "error"; ename: string; evalue: string; traceback: string[] }
  | { output_type: "unsupported"; original: Record<string, unknown> };

export type NotebookCell = {
  cell_type: NotebookCellType;
  id: string;
  metadata: Record<string, unknown>;
  source: string;
  attachments?: Record<string, NotebookMimeBundle>;
  execution_count?: number | null;
  outputs?: NotebookOutput[];
};

export type NotebookDocument = {
  id: string;
  nbformat: 4;
  nbformat_minor: number;
  metadata: Record<string, unknown>;
  cells: NotebookCell[];
};

export type NotebookDataFile = {
  id: string;
  notebookId: string;
  name: string;
  type: string;
  size: number;
  updatedAt: string;
  blob: Blob;
};

export const NOTEBOOK_FILE_LIMIT = 25 * 1024 * 1024;
export const NOTEBOOK_IMPORT_LIMIT = 25 * 1024 * 1024;
export const NOTEBOOK_MAX_CELLS = 2000;
export const NOTEBOOK_MAX_CELL_SOURCE = 500_000;
export const NOTEBOOK_MAX_OUTPUT = 20 * 1024 * 1024;
export const NOTEBOOK_MAX_PROJECT_FILES = 100;
export const NOTEBOOK_PROJECT_FILE_TOTAL_LIMIT = 100 * 1024 * 1024;
export const SUPPORTED_PYODIDE_PACKAGES = [
  "numpy", "pandas", "matplotlib", "scipy", "sympy", "scikit-learn", "seaborn", "networkx", "pillow",
] as const;

export function createNotebookId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `nb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export function createCell(cellType: NotebookCellType = "code", source = ""): NotebookCell {
  return {
    cell_type: cellType,
    id: createNotebookId(),
    metadata: {},
    source,
    ...(cellType === "code" ? { execution_count: null, outputs: [] } : {}),
  };
}

export function getNotebookTitle(notebook: NotebookDocument): string {
  const lycium = notebook.metadata.lycium;
  if (lycium && typeof lycium === "object" && "title" in lycium && typeof lycium.title === "string" && lycium.title.trim()) return lycium.title;
  return "Untitled notebook";
}

export function getNotebookFolder(notebook: NotebookDocument): string {
  const lycium = notebook.metadata.lycium;
  if (lycium && typeof lycium === "object" && "folder" in lycium && typeof lycium.folder === "string" && lycium.folder.trim()) return lycium.folder;
  return "My notebooks";
}

export function getNotebookLanguage(notebook: NotebookDocument): NotebookLanguage {
  const kernel = notebook.metadata.kernelspec;
  const language = kernel && typeof kernel === "object" && "language" in kernel ? kernel.language : undefined;
  return language === "javascript" || (language === undefined && notebook.metadata.language_info && typeof notebook.metadata.language_info === "object" && "name" in notebook.metadata.language_info && notebook.metadata.language_info.name === "javascript")
    ? "javascript"
    : "python";
}

export function createNotebook(title = "Untitled notebook", language: NotebookLanguage = "python"): NotebookDocument {
  const id = createNotebookId();
  const kernel = language === "python"
    ? { display_name: "Python 3 (Pyodide)", language: "python", name: "python3" }
    : { display_name: "JavaScript (Lycium)", language: "javascript", name: "lycium-javascript" };
  return {
    id,
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      kernelspec: kernel,
      language_info: { name: language },
      lycium: { id, title, folder: "My notebooks", updatedAt: new Date().toISOString() },
    },
    cells: [createCell("code", language === "python" ? "# Run this cell to start exploring\n2 + 2" : "// Run this cell to start exploring\n2 + 2")],
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function asSource(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && value.every(part => typeof part === "string")) return value.join("");
  throw new Error("A notebook cell contains invalid source text.");
}

function normalizeOutput(value: unknown): NotebookOutput | null {
  const output = asRecord(value);
  if (output.output_type === "stream") {
    const name = output.name === "stderr" ? "stderr" : "stdout";
    return { output_type: "stream", name, text: asSource(output.text) };
  }
  if (output.output_type === "error") {
    return {
      output_type: "error",
      ename: typeof output.ename === "string" ? output.ename.slice(0, 500) : "Error",
      evalue: typeof output.evalue === "string" ? output.evalue.slice(0, 20_000) : "Notebook error",
      traceback: Array.isArray(output.traceback) ? output.traceback.filter((line): line is string => typeof line === "string").slice(0, 200).map(line => line.slice(0, 4000)) : [],
    };
  }
  if ((output.output_type === "display_data" || output.output_type === "execute_result") && output.data && typeof output.data === "object") {
    const data = output.data as Record<string, unknown>;
    const normalized: NotebookMimeBundle = {};
    for (const [mime, content] of Object.entries(data)) {
      if (content === null || typeof content === "string" || typeof content === "number" || typeof content === "boolean" || Array.isArray(content) || (content && typeof content === "object")) normalized[mime] = content;
    }
    const metadata = asRecord(output.metadata);
    if (output.output_type === "execute_result") return { output_type: "execute_result", data: normalized, metadata, execution_count: typeof output.execution_count === "number" ? output.execution_count : null };
    return { output_type: "display_data", data: normalized, metadata };
  }
  // Preserve future Jupyter output types verbatim so a round trip does not
  // silently destroy output from kernels Lycium cannot render yet.
  if (typeof output.output_type === "string") return { output_type: "unsupported", original: output };
  return null;
}

function normalizeCell(value: unknown, index: number): NotebookCell {
  const cell = asRecord(value);
  const cellType = cell.cell_type;
  if (cellType !== "code" && cellType !== "markdown" && cellType !== "raw") throw new Error(`Notebook cell ${index + 1} has an unsupported type.`);
  const source = asSource(cell.source);
  if (source.length > NOTEBOOK_MAX_CELL_SOURCE) throw new Error(`Notebook cell ${index + 1} exceeds the ${NOTEBOOK_MAX_CELL_SOURCE.toLocaleString()} character limit.`);
  const id = typeof cell.id === "string" && cell.id.length > 0 && cell.id.length <= 64 ? cell.id : createNotebookId();
  const rawAttachments = asRecord(cell.attachments);
  const attachments = Object.fromEntries(Object.entries(rawAttachments).map(([name, bundle]) => [name, asRecord(bundle)])) as Record<string, NotebookMimeBundle>;
  const attachmentFields = Object.keys(attachments).length ? { attachments } : {};
  if (cellType === "code") {
    const outputs = Array.isArray(cell.outputs) ? cell.outputs.map(normalizeOutput).filter((output): output is NotebookOutput => output !== null) : [];
    const outputBytes = new TextEncoder().encode(JSON.stringify(outputs)).byteLength;
    if (outputBytes > NOTEBOOK_MAX_OUTPUT) throw new Error(`Notebook cell ${index + 1} output exceeds the 20 MB limit.`);
    return {
      cell_type: "code", id, metadata: asRecord(cell.metadata), source, ...attachmentFields,
      execution_count: typeof cell.execution_count === "number" ? cell.execution_count : null,
      outputs,
    };
  }
  return { cell_type: cellType, id, metadata: asRecord(cell.metadata), source, ...attachmentFields };
}

function fromLegacyNotebook(value: Record<string, unknown>): NotebookDocument {
  if (value.format !== "lycium-notebook" || value.version !== 1 || !Array.isArray(value.cells)) throw new Error("This is not a supported Jupyter notebook or Lycium legacy notebook.");
  const title = typeof value.title === "string" ? value.title.slice(0, 160) : "Imported notebook";
  const cells = value.cells.map((candidate, index) => {
    const legacy = asRecord(candidate);
    const type = legacy.type === "markdown" ? "markdown" : legacy.type === "code" ? "code" : undefined;
    if (!type || typeof legacy.source !== "string") throw new Error(`Legacy notebook cell ${index + 1} is invalid.`);
    const cell = createCell(type, legacy.source.slice(0, NOTEBOOK_MAX_CELL_SOURCE));
    if (typeof legacy.output === "string" && legacy.output) {
      cell.outputs = legacy.status === "error"
        ? [{ output_type: "error", ename: "ExecutionError", evalue: legacy.output.slice(0, 20_000), traceback: [] }]
        : [{ output_type: "stream", name: "stdout", text: legacy.output.slice(0, 100_000) }];
    }
    return cell;
  });
  return { ...createNotebook(title, "javascript"), cells: cells.length ? cells : [createCell("code")] };
}

export function parseNotebook(value: unknown, fallbackTitle?: string): NotebookDocument {
  const record = asRecord(value);
  if (record.format === "lycium-notebook") return fromLegacyNotebook(record);
  if (record.nbformat !== 4 || !Array.isArray(record.cells)) throw new Error("This is not a supported Jupyter Notebook v4 document.");
  if (record.cells.length > NOTEBOOK_MAX_CELLS) throw new Error(`Notebooks are limited to ${NOTEBOOK_MAX_CELLS.toLocaleString()} cells.`);
  const metadata = asRecord(record.metadata);
  const lycium = asRecord(metadata.lycium);
  if (fallbackTitle && typeof lycium.title !== "string") metadata.lycium = { ...lycium, title: fallbackTitle.slice(0, 160) };
  const language = getNotebookLanguage({ metadata } as NotebookDocument);
  const kernelspec = asRecord(metadata.kernelspec);
  const languageInfo = asRecord(metadata.language_info);
  if (!Object.keys(kernelspec).length) metadata.kernelspec = language === "python"
    ? { display_name: "Python 3 (Pyodide)", language: "python", name: "python3" }
    : { display_name: "JavaScript (Lycium)", language: "javascript", name: "lycium-javascript" };
  if (!Object.keys(languageInfo).length) metadata.language_info = { name: language };
  const notebook: NotebookDocument = {
    id: typeof lycium.id === "string" ? lycium.id : createNotebookId(),
    nbformat: 4,
    nbformat_minor: typeof record.nbformat_minor === "number" ? Math.max(0, record.nbformat_minor) : 5,
    metadata,
    cells: record.cells.map(normalizeCell),
  };
  const cellIds = new Set<string>();
  for (const cell of notebook.cells) {
    if (cellIds.has(cell.id)) cell.id = createNotebookId();
    cellIds.add(cell.id);
  }
  const byteSize = new TextEncoder().encode(JSON.stringify(notebook)).byteLength;
  if (byteSize > NOTEBOOK_IMPORT_LIMIT) throw new Error("The notebook exceeds the 25 MB import limit.");
  return notebook;
}

export function copyNotebookAsNew(notebook: NotebookDocument, title = getNotebookTitle(notebook)): NotebookDocument {
  const copied = structuredClone(notebook);
  copied.id = createNotebookId();
  copied.metadata = {
    ...copied.metadata,
    lycium: { ...asRecord(copied.metadata.lycium), id: copied.id, title, folder: "My notebooks", updatedAt: new Date().toISOString() },
  };
  return copied;
}

export function serializeNotebook(notebook: NotebookDocument): Record<string, unknown> {
  return {
    nbformat: notebook.nbformat,
    nbformat_minor: notebook.nbformat_minor,
    metadata: notebook.metadata,
    cells: notebook.cells.map(cell => ({
      ...cell,
      ...(cell.outputs ? { outputs: cell.outputs.map(output => output.output_type === "unsupported" ? output.original : output) } : {}),
    })),
  };
}

export function updateNotebookTitle(notebook: NotebookDocument, title: string): NotebookDocument {
  return {
    ...notebook,
    metadata: { ...notebook.metadata, lycium: { ...asRecord(notebook.metadata.lycium), id: notebook.id, title: title.slice(0, 160) } },
  };
}

export function updateNotebookFolder(notebook: NotebookDocument, folder: string): NotebookDocument {
  return {
    ...notebook,
    metadata: { ...notebook.metadata, lycium: { ...asRecord(notebook.metadata.lycium), id: notebook.id, folder: folder.slice(0, 80) || "My notebooks" } },
  };
}

export function updateNotebookLanguage(notebook: NotebookDocument, language: NotebookLanguage): NotebookDocument {
  const kernel = language === "python"
    ? { display_name: "Python 3 (Pyodide)", language: "python", name: "python3" }
    : { display_name: "JavaScript (Lycium)", language: "javascript", name: "lycium-javascript" };
  return { ...notebook, metadata: { ...notebook.metadata, kernelspec: kernel, language_info: { ...asRecord(notebook.metadata.language_info), name: language } } };
}

export function createStarterNotebook(template: "blank" | "python" | "numpy" | "pandas" | "matplotlib" | "statistics" | "sympy" | "numerical"): NotebookDocument {
  const templates: Record<Exclude<typeof template, "blank">, { title: string; cells: Array<[NotebookCellType, string]> }> = {
    python: { title: "Python fundamentals", cells: [["markdown", "# Python fundamentals\n\nUse variables, functions, and the standard library to make small calculations."], ["code", "numbers = [12, 18, 21, 29]\nmean = sum(numbers) / len(numbers)\nmean"], ["code", "def describe(values):\n    return {\"count\": len(values), \"min\": min(values), \"max\": max(values)}\n\ndescribe(numbers)"]] },
    numpy: { title: "NumPy arrays", cells: [["markdown", "# Explore a distribution\n\nNumPy provides arrays and reproducible random sampling. This example fixes the seed so the result is repeatable."], ["code", "import numpy as np\nrng = np.random.default_rng(42)\ndata = rng.normal(100, 15, 1000)\nfloat(data.mean()), float(data.std(ddof=1))"], ["code", "np.percentile(data, [25, 50, 75])"]] },
    pandas: { title: "Analyze a dataset with pandas", cells: [["markdown", "# Inspect tabular data\n\nCreate a small DataFrame, inspect its summary, then calculate a grouped result."], ["code", "import pandas as pd\ndf = pd.DataFrame({\"group\": [\"A\", \"A\", \"B\", \"B\"], \"value\": [4.2, 5.1, 7.0, 8.4]})\ndf"], ["code", "df.groupby(\"group\")[\"value\"].agg([\"count\", \"mean\", \"std\"])"]] },
    matplotlib: { title: "Visualize data with Matplotlib", cells: [["markdown", "# Compare two series\n\nBuild a plot from values and label it so its meaning is clear."], ["code", "import matplotlib.pyplot as plt\n\nyears = [2021, 2022, 2023, 2024]\nvalues = [14, 18, 17, 23]\nplt.plot(years, values, marker=\"o\")\nplt.title(\"A small time series\")\nplt.xlabel(\"Year\")\nplt.ylabel(\"Value\")\nplt.grid(alpha=0.25)\nplt.show()"]] },
    statistics: { title: "Introductory statistics", cells: [["markdown", "# Describe and compare samples\n\nUse sample statistics to summarize a distribution and compare a value with the mean."], ["code", "import numpy as np\nrng = np.random.default_rng(7)\nsample = rng.normal(loc=25, scale=4, size=80)\nmean = float(sample.mean())\nstandard_deviation = float(sample.std(ddof=1))\n{\"mean\": mean, \"sample standard deviation\": standard_deviation}"], ["code", "z_score = (31 - mean) / standard_deviation\nz_score"]] },
    sympy: { title: "Symbolic mathematics with SymPy", cells: [["markdown", "# Solve and differentiate symbolically\n\nUnlike numerical approximations, symbolic expressions preserve exact relationships."], ["code", "import sympy as sp\nx = sp.symbols(\"x\")\nexpression = x**2 - 5*x + 6\nsp.factor(expression)"], ["code", "sp.solve(expression, x), sp.diff(sp.sin(x) * sp.exp(x), x)"]] },
    numerical: { title: "Numerical methods", cells: [["markdown", "# Approximate a derivative\n\nA centered finite difference estimates the slope using nearby function values."], ["code", "import numpy as np\ndef f(x):\n    return np.sin(x)\n\ndef centered_difference(function, x, h=1e-5):\n    return (function(x + h) - function(x - h)) / (2 * h)\n\npoint = np.pi / 4\ncentered_difference(f, point), np.cos(point)"], ["code", "error = abs(centered_difference(f, point) - np.cos(point))\nerror"]] },
  };
  if (template === "blank") return createNotebook("Untitled notebook", "python");
  const selected = templates[template];
  const notebook = createNotebook(selected.title, "python");
  notebook.cells = selected.cells.map(([type, source]) => createCell(type, source));
  return notebook;
}

/** Undo cell ordering/insertion/deletion without discarding subsequent content or metadata edits. */
export function restoreNotebookStructure(current: NotebookDocument, prior: NotebookDocument): NotebookDocument {
  if (current.id !== prior.id) return current;
  const cells = new Map(current.cells.map(cell => [cell.id, cell]));
  return { ...current, cells: prior.cells.map(cell => cells.get(cell.id) ?? cell) };
}
