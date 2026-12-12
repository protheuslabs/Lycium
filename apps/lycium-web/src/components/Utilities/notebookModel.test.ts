import { describe, expect, it } from "vitest";
import {
  copyNotebookAsNew,
  createNotebook,
  getNotebookLanguage,
  getNotebookTitle,
  parseNotebook,
  serializeNotebook,
} from "./notebookModel";

describe("Notebook Studio document compatibility", () => {
  it("round-trips Jupyter v4 cells, metadata, execution counts, and MIME outputs", () => {
    const source = {
      nbformat: 4,
      nbformat_minor: 5,
      metadata: {
        kernelspec: { display_name: "Python 3", language: "python", name: "python3" },
        custom: { authors: ["Lycium"] },
      },
      cells: [
        { cell_type: "markdown", id: "intro", metadata: { tags: ["lecture"] }, source: ["# Analysis\n", "Equation: $x^2$." ], attachments: { "plot.png": { "image/png": ["aW1hZ2U="] } } },
        {
          cell_type: "code", id: "analysis", metadata: { collapsed: false }, source: ["print('ready')\n", "2 + 2"], execution_count: 7,
          outputs: [
            { output_type: "stream", name: "stdout", text: ["ready", "\n"] },
            { output_type: "execute_result", execution_count: 7, metadata: {}, data: { "text/plain": "4", "application/json": { result: 4 } } },
            { output_type: "display_data", metadata: {}, data: { "image/png": "aW1hZ2U=", "text/plain": "plot", "application/json": [1, true, null] } },
          ],
        },
        { cell_type: "raw", id: "notes", metadata: {}, source: "Do not execute" },
      ],
    };

    const notebook = parseNotebook(source);
    const exported = serializeNotebook(notebook);

    expect(notebook.cells.map(cell => cell.cell_type)).toEqual(["markdown", "code", "raw"]);
    expect(notebook.cells[1]?.execution_count).toBe(7);
    expect(notebook.cells[1]?.outputs).toHaveLength(3);
    expect(exported).toMatchObject({ nbformat: 4, nbformat_minor: 5, metadata: source.metadata });
    expect(exported.cells).toEqual([
      { cell_type: "markdown", id: "intro", metadata: { tags: ["lecture"] }, source: "# Analysis\nEquation: $x^2$.", attachments: { "plot.png": { "image/png": ["aW1hZ2U="] } } },
      {
        cell_type: "code", id: "analysis", metadata: { collapsed: false }, source: "print('ready')\n2 + 2", execution_count: 7,
        outputs: [
          { output_type: "stream", name: "stdout", text: "ready\n" },
          { output_type: "execute_result", execution_count: 7, metadata: {}, data: { "text/plain": "4", "application/json": { result: 4 } } },
          { output_type: "display_data", metadata: {}, data: { "image/png": "aW1hZ2U=", "text/plain": "plot", "application/json": [1, true, null] } },
        ],
      },
      { cell_type: "raw", id: "notes", metadata: {}, source: "Do not execute" },
    ]);
  });

  it("preserves output records from kernels whose MIME output is not supported yet", () => {
    const futureOutput = {
      output_type: "future_display", bundle: { "application/x-future": { value: 42 } }, metadata: { trusted: true },
    };
    const notebook = parseNotebook({ nbformat: 4, nbformat_minor: 5, metadata: {}, cells: [
      { cell_type: "code", id: "future", source: "display_future()", outputs: [futureOutput], execution_count: 2 },
    ] });

    expect(notebook.cells[0]?.outputs?.[0]).toEqual({ output_type: "unsupported", original: futureOutput });
    expect((serializeNotebook(notebook).cells as Array<Record<string, unknown>>)[0]).toMatchObject({ outputs: [futureOutput], execution_count: 2 });
  });

  it("creates a distinct Lycium identity when copying or importing a notebook", () => {
    const notebook = createNotebook("Experiment", "javascript");
    const copied = copyNotebookAsNew(notebook, "Imported experiment");

    expect(copied.id).not.toBe(notebook.id);
    expect(getNotebookTitle(copied)).toBe("Imported experiment");
    expect(getNotebookLanguage(copied)).toBe("javascript");
    expect(copied.cells[0]?.execution_count).toBeNull();
  });

  it("repairs duplicate imported cell ids so editing and rendering remain deterministic", () => {
    const notebook = parseNotebook({ nbformat: 4, cells: [
      { cell_type: "markdown", id: "duplicate", source: "one" },
      { cell_type: "code", id: "duplicate", source: "2 + 2", outputs: [] },
    ] });
    expect(notebook.cells[0]?.id).toBe("duplicate");
    expect(notebook.cells[1]?.id).not.toBe("duplicate");
  });

  it("replaces imported cell ids that exceed the nbformat length limit", () => {
    const notebook = parseNotebook({ nbformat: 4, nbformat_minor: 5, cells: [
      { cell_type: "markdown", id: "x".repeat(65), source: "Notebook cell" },
    ] });
    expect(notebook.cells[0]?.id).not.toBe("x".repeat(65));
    expect(notebook.cells[0]?.id.length).toBeLessThanOrEqual(64);
  });

  it("migrates the previous Lycium notebook format without executing stored source", () => {
    const migrated = parseNotebook({
      format: "lycium-notebook", version: 1, title: "Old notebook",
      cells: [
        { type: "markdown", source: "# Existing notes" },
        { type: "code", source: "2 + 2", output: "4", status: "complete" },
      ],
    });

    expect(getNotebookTitle(migrated)).toBe("Old notebook");
    expect(getNotebookLanguage(migrated)).toBe("javascript");
    expect(migrated.cells[1]?.source).toBe("2 + 2");
    expect(migrated.cells[1]?.execution_count).toBeNull();
    expect(migrated.cells[1]?.outputs?.[0]).toMatchObject({ output_type: "stream", text: "4" });
  });

  it("rejects unsupported formats, invalid cells, and resource-limit violations", () => {
    expect(() => parseNotebook({ nbformat: 3, cells: [] })).toThrow(/Jupyter Notebook v4/);
    expect(() => parseNotebook({ nbformat: 4, cells: [{ cell_type: "raw" }]})).toThrow(/invalid source text/);
    expect(() => parseNotebook({ nbformat: 4, cells: Array.from({ length: 2001 }, () => ({ cell_type: "raw", source: "" })) })).toThrow(/limited to 2,000 cells/);
    expect(() => parseNotebook({ nbformat: 4, cells: [{ cell_type: "code", source: "x".repeat(500_001) }] })).toThrow(/character limit/);
  });
});
