import { expect, it } from "vitest";
import { analyzeBooleanExpression } from "./booleanAlgebraModel";
import { karnaughMap } from "./booleanKarnaugh";
it("orders four-variable cells in Gray code and retains truth values", () => {
  const map = karnaughMap(analyzeBooleanExpression("A AND D OR B AND C"))!;
  expect(map.columns).toEqual(["00", "01", "11", "10"]);
  expect(map.rows.map(r => r.label)).toEqual(["00", "01", "11", "10"]);
  expect(new Set(map.rows.flatMap(r => r.cells.map(c => c.mintermIndex))).size).toBe(16);
  expect(map.rows[0]!.cells[1]!.output).toBe(false);
});
