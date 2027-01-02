import { expect, it } from "vitest";
import { buildTableSql, validPostgresIdentifier } from "./DatabaseDesignerUtility";
import { addMapNode, EMPTY_CONCEPT_MAP, updateMapNode, removeMapNode } from "./conceptMapModel";
import { projectPricingCohort } from "./pricingSimulatorModel";

it("checks PostgreSQL identifier byte lengths, not UTF-16 character counts", () => {
  expect(validPostgresIdentifier("é".repeat(31) + "a")).toBe(true);
  expect(validPostgresIdentifier("é".repeat(32))).toBe(false);
  const column = { id: "a", name: "é".repeat(32), type: "TEXT", pk: false, nullable: true };
  expect(buildTableSql("orders", [column])).toBe("");
  expect(buildTableSql("a".repeat(64), [{ ...column, name: "id" }])).toBe("");
  expect(buildTableSql("orders", [{ ...column, name: "é".repeat(31) + "a" }])).toContain("CREATE TABLE");
});

it("moves branches without creating cycles or silently dropping descendants", () => {
  let map = addMapNode(EMPTY_CONCEPT_MAP, { id: "a", text: "A", parentId: "root", relation: "contains" });
  map = addMapNode(map, { id: "b", text: "B", parentId: "a", relation: "contains" });
  map = addMapNode(map, { id: "c", text: "C", parentId: "root", relation: "includes" });
  expect(() => updateMapNode(map, "a", { parentId: "b" })).toThrow("descendants");
  expect(() => updateMapNode(map, "b", { parentId: "unknown" })).toThrow("existing");
  const moved = updateMapNode(map, "a", { parentId: "c" });
  expect(moved.nodes.find(n => n.id === "a")?.parentId).toBe("c");
  expect(removeMapNode(moved, "c").nodes).toHaveLength(1);
});

it("projects 12 months from the same cohort with month-end churn", () => {
  const result = projectPricingCohort("20", "5", "100", "10")!;
  expect(result.rows).toHaveLength(12);
  expect(result.rows[0]).toEqual({ month: 1, customers: 100, revenue: 2000, profit: 1500 });
  expect(result.rows[1]).toEqual({ month: 2, customers: 90, revenue: 1800, profit: 1350 });
  expect(result.totalRevenue).toBeCloseTo(2000 * (1 - .9 ** 12) / .1);
  expect(projectPricingCohort("20", "5", "100", "0")?.totalProfit).toBe(18000);
  expect(projectPricingCohort("20", "5", "100", "100")?.totalRevenue).toBe(2000);
  expect(projectPricingCohort("20", "5", "", "100")).toBeNull();
  expect(projectPricingCohort("1e307", "0", "10", "0")).toBeNull();
});
