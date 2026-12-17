import { describe, expect, it } from "vitest";
import {
  buildCreateTableSql,
  buildTableAlterDdl,
  buildDeleteRowSql,
  buildTableFilterSql,
  buildInsertRowSql,
  buildSchemaDesignerDdl,
  buildSqlCompletionSchema,
  buildTableSelectSql,
  buildUpdateRowSql,
  databaseValueFromInput,
} from "./databaseStudioModel";

describe("Database Studio SQL helpers", () => {
  it("quotes discovered schema and table names without changing their identity", () => {
    expect(buildTableSelectSql('school"data', "student records")).toBe(
      'SELECT * FROM "school""data"."student records" LIMIT 100;',
    );
  });

  it("builds a safe, case-insensitive table filter with a bound value", () => {
    expect(buildTableFilterSql("public", "student records", 'full"name')).toBe(
      'SELECT * FROM "public"."student records" WHERE strpos(lower("full""name"::text), lower($1)) > 0 LIMIT 100;',
    );
  });

  it("provides a useful PostgreSQL table template without executing it", () => {
    expect(buildCreateTableSql()).toContain("PRIMARY KEY");
    expect(buildCreateTableSql()).toContain("TIMESTAMPTZ");
  });

  it("builds editor completions from observed database metadata", () => {
    const schema = buildSqlCompletionSchema({
      schemas: ["public"],
      tables: [{
        schema: "public",
        name: "students",
        kind: "table",
        columns: [
          { name: "id", dataType: "bigint", nullable: false, primaryKey: true, foreignKey: false },
          { name: "full_name", dataType: "text", nullable: false, primaryKey: false, foreignKey: false },
        ],
      }],
    });

    expect(schema).toEqual({ public: { students: ["id", "full_name"] } });
  });

  it("generates a related multi-table schema with primary and foreign keys", () => {
    const ddl = buildSchemaDesignerDdl([
      { id: "student", name: "students", columns: [
        { id: "student-id", name: "id", type: "BIGINT", primaryKey: true, required: true, identity: true },
        { id: "student-name", name: "name", type: "TEXT", primaryKey: false, required: true, identity: false },
      ] },
      { id: "enrollment", name: "enrollments", columns: [
        { id: "enrollment-id", name: "id", type: "BIGINT", primaryKey: true, required: true, identity: true },
        { id: "student-ref", name: "student_id", type: "BIGINT", primaryKey: false, required: true, identity: false, reference: { table: "students", column: "id" } },
      ] },
    ]);

    expect(ddl).toContain('CREATE TABLE "public"."students"');
    expect(ddl).toContain('CREATE TABLE "public"."enrollments"');
    expect(ddl).toContain('FOREIGN KEY ("student_id") REFERENCES "public"."students" ("id")');
    expect(ddl.indexOf("CREATE TABLE")).toBeLessThan(ddl.indexOf("ALTER TABLE"));
  });

  it("rejects invalid schema relationships and duplicate names", () => {
    expect(() => buildSchemaDesignerDdl([
      { id: "t1", name: "things", columns: [
        { id: "c1", name: "id", type: "BIGINT", primaryKey: true, required: true, identity: true },
        { id: "c2", name: "parent_id", type: "BIGINT", primaryKey: false, required: false, identity: false, reference: { table: "missing", column: "id" } },
      ] },
    ])).toThrow(/does not exist/);
    expect(() => buildSchemaDesignerDdl([
      { id: "t1", name: "same", columns: [{ id: "c1", name: "id", type: "INTEGER", primaryKey: true, required: true, identity: true }] },
      { id: "t2", name: "SAME", columns: [{ id: "c2", name: "id", type: "INTEGER", primaryKey: true, required: true, identity: true }] },
    ])).toThrow(/duplicated/);
  });

  it("builds parameterized CRUD and validates edited values", () => {
    expect(buildInsertRowSql("public", "student records", ["name", "age"])).toBe(
      'INSERT INTO "public"."student records" ("name", "age") VALUES ($1, $2);',
    );
    expect(buildUpdateRowSql("public", "students", ["name"], ["id"])).toContain('WHERE "id" IS NOT DISTINCT FROM $2');
    expect(buildDeleteRowSql("public", "students", ["id"])).toContain('WHERE "id" IS NOT DISTINCT FROM $1');
    expect(databaseValueFromInput("42", "integer")).toBe(42);
    expect(databaseValueFromInput("false", "boolean")).toBe(false);
    expect(databaseValueFromInput('{"ok":true}', "jsonb")).toEqual({ ok: true });
    expect(() => databaseValueFromInput("many", "integer")).toThrow(/whole number/);
  });
});

it("requires and emits complete composite foreign keys", () => {
  const key = (id: string) => ({ id, name: id, type: "INTEGER" as const, primaryKey: true, required: true, identity: false });
  const ref = (id: string) => ({ ...key(id), primaryKey: false, reference: { table: "parent", column: id } });
  const parent = { id: "p", name: "parent", columns: [key("a"), key("b")] };
  const child = { id: "c", name: "child", columns: [key("id"), ref("b"), ref("a")] };
  expect(buildSchemaDesignerDdl([parent, child])).toContain('FOREIGN KEY ("a", "b") REFERENCES "public"."parent" ("a", "b")');
  expect(() => buildSchemaDesignerDdl([parent, { ...child, columns: child.columns.slice(0, 2) }])).toThrow(/composite/);
});

it("keeps distinct composite relationships to the same table separate", () => {
  const key = (name: string) => ({ id: name, name, type: "INTEGER" as const, primaryKey: true, required: true, identity: false });
  const ref = (name: string, column: string, group: string) => ({ ...key(name), primaryKey: false, reference: { table: "parent", column, group } });
  const ddl = buildSchemaDesignerDdl([
    { id: "p", name: "parent", columns: [key("a"), key("b")] },
    { id: "c", name: "child", columns: [key("id"), ref("a1", "a", "first"), ref("b1", "b", "first"), ref("a2", "a", "second"), ref("b2", "b", "second")] },
  ]);
  expect(ddl).toContain('FOREIGN KEY ("a1", "b1")');
  expect(ddl).toContain('FOREIGN KEY ("a2", "b2")');
});

it("previews safe alterations without dropping existing columns", () => {
  const table = { schema: "public", name: "items", kind: "table" as const, columns: [{ name: "name", dataType: "text", nullable: true, primaryKey: false, foreignKey: false }] };
  expect(buildTableAlterDdl(table, [{ originalName: "name", name: 'display"name', required: true }, { name: "count", type: "INTEGER", required: false }])).toContain('RENAME COLUMN "name" TO "display""name"');
  expect(buildTableAlterDdl(table, [{ originalName: "name", name: "name", required: true }])).toContain('ALTER COLUMN "name" SET NOT NULL');
  expect(() => buildTableAlterDdl(table, [])).toThrow(/Removing/);
});
