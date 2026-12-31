import { describe, expect, it } from "vitest";
import { buildTableLoadSql, rowsToCsv, sanitizeSqlTableName, nextSqlTableName } from "./sqlScratchpadModel";

describe("sql scratchpad model", () => {
  it("sanitizes filenames into valid SQL table identifiers", () => {
    expect(sanitizeSqlTableName("2026-grades.csv")).toBe("t_2026_grades");
    expect(sanitizeSqlTableName("Campus Survey (Final).json")).toBe("campus_survey_final");
    expect(buildTableLoadSql("data.parquet", "data")).toContain("read_parquet('data.parquet')");
  });

  it("serializes query results to RFC-4180 CSV", () => {
    const csv = rowsToCsv(["name", "note"], [{ name: "Alex", note: "A, B" }]);
    expect(csv).toBe('name,note\nAlex,"A, B"');
  });
});

it("protects existing imported tables from collisions and supports reserved identifiers", () => {
  expect(nextSqlTableName("Select.csv", ["SELECT", "select_2"])).toBe("select_3");
  expect(buildTableLoadSql("select.csv", "select")).toContain('CREATE TABLE "select" AS');
  expect(buildTableLoadSql("a'b.csv", 'a"b')).toContain(`"a""b" AS SELECT * FROM read_csv_auto('a''b.csv')`);
});
