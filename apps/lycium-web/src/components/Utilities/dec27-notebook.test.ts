import { expect, test } from "vitest";
import { createCell, createNotebook, restoreNotebookStructure } from "./notebookModel";
test("undo restores cell ordering and deleted cells but preserves subsequent edits and notebook metadata", () => {
  const prior = createNotebook("prior");
  const removed = createCell("code", "deleted cell");
  prior.cells.push(removed);
  const retained = { ...prior.cells[0]!, source: "edited later" };
  const current = { ...prior, metadata: { ...prior.metadata, custom: "new" }, cells: [createCell(), retained] };
  const restored = restoreNotebookStructure(current, prior);
  expect(restored.cells).toEqual([retained, removed]);
  expect(restored.metadata.custom).toBe("new");
  const other = createNotebook("other");
  expect(restoreNotebookStructure(other, prior)).toBe(other);
});
