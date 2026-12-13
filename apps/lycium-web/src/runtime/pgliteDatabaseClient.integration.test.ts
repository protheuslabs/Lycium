import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { formatDatabaseValue } from "./databaseRuntime";
import { createPGliteDatabaseSession } from "./pgliteDatabaseClient";
import { buildSchemaDesignerDdl, buildInsertRowSql, buildUpdateRowSql, buildDeleteRowSql } from "../components/Utilities/databaseStudioModel";

describe("PGlite Database Studio runtime", () => {
  let database: PGlite;
  let session: ReturnType<typeof createPGliteDatabaseSession>;

  beforeEach(async () => {
    database = new PGlite();
    await database.waitReady;
    session = createPGliteDatabaseSession("integration-test", database);
  });

  afterEach(async () => {
    await database.close();
  });

  it("executes actual PostgreSQL DDL, inserts, joins, and aggregates", async () => {
    await session.execute(`
      CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
      CREATE TABLE courses (id INTEGER PRIMARY KEY, title TEXT NOT NULL);
      CREATE TABLE enrollments (
        student_id INTEGER REFERENCES students(id),
        course_id INTEGER REFERENCES courses(id),
        PRIMARY KEY (student_id, course_id)
      );
      INSERT INTO students VALUES (1, 'Ada'), (2, 'Grace');
      INSERT INTO courses VALUES (10, 'Databases'), (11, 'Statistics');
      INSERT INTO enrollments VALUES (1, 10), (1, 11), (2, 10);
    `);

    const joined = await session.execute(`
      SELECT students.name, courses.title
      FROM enrollments
      JOIN students ON students.id = enrollments.student_id
      JOIN courses ON courses.id = enrollments.course_id
      ORDER BY students.name, courses.title;
    `);
    expect(joined.results[0]?.rows).toEqual([
      { name: "Ada", title: "Databases" },
      { name: "Ada", title: "Statistics" },
      { name: "Grace", title: "Databases" },
    ]);

    const aggregate = await session.execute(`
      SELECT courses.title, COUNT(*) AS enrollment_count
      FROM enrollments JOIN courses ON courses.id = enrollments.course_id
      GROUP BY courses.title ORDER BY courses.title;
    `);
    expect(aggregate.results[0]?.rows.map((row) => [row.title, Number(formatDatabaseValue(row.enrollment_count))])).toEqual([
      ["Databases", 2],
      ["Statistics", 1],
    ]);
  });

  it("introspects actual schemas, tables, columns, and key constraints", async () => {
    await session.execute(`
      CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
      CREATE TABLE enrollments (
        student_id INTEGER REFERENCES students(id),
        course_code TEXT,
        PRIMARY KEY (student_id, course_code)
      );
      CREATE VIEW active_students AS SELECT id, name FROM students;
    `);

    const snapshot = await session.inspectSchema();
    const students = snapshot.tables.find((table) => table.name === "students");
    const enrollments = snapshot.tables.find((table) => table.name === "enrollments");
    const view = snapshot.tables.find((table) => table.name === "active_students");

    expect(snapshot.schemas).toContain("public");
    expect(students?.columns.find((column) => column.name === "id")?.primaryKey).toBe(true);
    expect(enrollments?.columns.find((column) => column.name === "student_id")?.foreignKey).toBe(true);
    expect(enrollments?.columns.find((column) => column.name === "student_id")?.reference).toEqual({ schema: "public", table: "students", column: "id" });
    expect(view?.kind).toBe("view");
  });

  it("returns real engine errors for invalid SQL and foreign-key violations", async () => {
    await session.execute("CREATE TABLE students (id INTEGER PRIMARY KEY);");
    await session.execute("CREATE TABLE enrollments (student_id INTEGER REFERENCES students(id));");

    await expect(session.execute("SELECT missing_column FROM students;")).rejects.toThrow(/missing_column|column/i);
    await expect(session.execute("SELECT * FROM missing_table;")).rejects.toThrow(/missing_table|relation/i);
    await expect(session.execute("INSERT INTO enrollments VALUES (404);")).rejects.toThrow(/foreign key/i);
  });

  it("honors transactions and reports rollback as a successful engine result", async () => {
    await session.execute("CREATE TABLE notes (id INTEGER PRIMARY KEY, body TEXT NOT NULL);");
    const rollback = await session.execute(`
      BEGIN;
      INSERT INTO notes VALUES (1, 'temporary');
      ROLLBACK;
    `);
    const rows = await session.execute("SELECT * FROM notes;");

    expect(rollback.results.at(-1)?.command).toBe("ROLLBACK");
    expect(rows.results[0]?.rows).toEqual([]);
  });

  it("applies designer DDL transactionally and introspects generated relationships", async () => {
    const ddl = buildSchemaDesignerDdl([
      { id: "enrollments", name: "enrollments", columns: [
        { id: "enrollment-id", name: "id", type: "BIGINT", primaryKey: true, required: true, identity: true },
        { id: "student-id", name: "student_id", type: "BIGINT", primaryKey: false, required: true, identity: false, reference: { table: "students", column: "id" } },
      ] },
      { id: "students", name: "students", columns: [
        { id: "student-id", name: "id", type: "BIGINT", primaryKey: true, required: true, identity: true },
        { id: "student-name", name: "name", type: "TEXT", primaryKey: false, required: true, identity: false },
      ] },
    ]);
    await session.execute(`BEGIN; ${ddl} COMMIT;`);
    const snapshot = await session.inspectSchema();
    expect(snapshot.tables.find((table) => table.name === "enrollments")?.columns.find((column) => column.name === "student_id")?.reference)
      .toEqual({ schema: "public", table: "students", column: "id" });
  });

  it("runs parameterized inserts, updates, and deletes against the real database", async () => {
    await session.execute("CREATE TABLE notes (id BIGINT PRIMARY KEY, title TEXT NOT NULL);");
    await session.execute(buildInsertRowSql("public", "notes", ["id", "title"]), { parameters: [1n, "first draft"] });
    await session.execute(buildUpdateRowSql("public", "notes", ["title"], ["id"]), { parameters: ["revised", 1n] });
    const updated = await session.execute("SELECT id, title FROM notes;");
    expect(updated.results[0]?.rows).toEqual([{ id: 1, title: "revised" }]);
    await session.execute(buildDeleteRowSql("public", "notes", ["id"]), { parameters: [1n] });
    expect((await session.execute("SELECT * FROM notes;")).results[0]?.rows).toEqual([]);
  });

  it("bounds simple SELECT result transfer and reports that the count is a lower bound", async () => {
    const result = await session.execute("SELECT generate_series AS number FROM generate_series(1, 10000);", { maxRows: 3 });
    expect(result.results[0]?.rows).toEqual([{ number: 1 }, { number: 2 }, { number: 3 }]);
    expect(result.results[0]?.truncated).toBe(true);
    expect(result.results[0]?.totalRowsExact).toBe(false);
  });

  it("exports a portable database backup that restores as an independent PostgreSQL database", async () => {
    await session.execute("CREATE TABLE backup_check (id INTEGER PRIMARY KEY, label TEXT NOT NULL); INSERT INTO backup_check VALUES (1, 'restored');");
    const backup = await session.exportBackup?.();
    expect(backup).toBeInstanceOf(Blob);
    if (!backup) throw new Error("The PGlite session does not provide backup export.");
    const restored = await PGlite.create({ dataDir: "memory://lycium-database-studio-backup-restore", loadDataDir: backup });
    try {
      await restored.waitReady;
      const rows = await restored.query<{ label: string }>("SELECT label FROM backup_check;");
      expect(rows.rows).toEqual([{ label: "restored" }]);
    } finally {
      await restored.close();
    }
  });
});
