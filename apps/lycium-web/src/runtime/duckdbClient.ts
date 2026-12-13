import {
  boundSimpleSelect,
  DATABASE_ENGINE_PROFILES,
  type DatabaseExecution,
  type DatabaseQueryOptions,
  type DatabaseResultSet,
  type DatabaseRuntimeSession,
  type DatabaseSchemaSnapshot,
} from "./databaseRuntime";

type DuckDbInstance = import("@duckdb/duckdb-wasm").AsyncDuckDB;
type DuckDbConnection = Awaited<ReturnType<DuckDbInstance["connect"]>>;
type DuckDbTable = Awaited<ReturnType<DuckDbConnection["query"]>>;
type DuckDbSessionHandle = { connection: DuckDbConnection; schema: string };

let dbPromise: Promise<DuckDbInstance> | null = null;
let workerUrl: string | null = null;
const projectConnections = new Map<string, Promise<DuckDbSessionHandle>>();
const DEFAULT_RESULT_LIMIT = 500;

async function getDuckDb(): Promise<DuckDbInstance> {
  if (dbPromise) return dbPromise;
  dbPromise = (async () => {
    const duckdb = await import("@duckdb/duckdb-wasm");
    const bundles = duckdb.getJsDelivrBundles();
    const bundle = await duckdb.selectBundle(bundles);
    workerUrl = URL.createObjectURL(
      new Blob([`importScripts("${bundle.mainWorker!}");`], { type: "text/javascript" }),
    );
    const worker = new Worker(workerUrl);
    const logger = new duckdb.ConsoleLogger(duckdb.LogLevel.WARNING);
    const db = new duckdb.AsyncDuckDB(logger, worker);
    await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
    return db;
  })();
  try {
    return await dbPromise;
  } catch (error) {
    dbPromise = null;
    throw error;
  }
}

function schemaForProject(projectId: string): string {
  const slug = projectId.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 32) || "default";
  return `lycium_${slug}`;
}

function quoteIdentifier(identifier: string): string {
  return `"${identifier.replaceAll('"', '""')}"`;
}

function quoteLiteral(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

async function openProjectConnection(projectId: string): Promise<DuckDbSessionHandle> {
  const existing = projectConnections.get(projectId);
  if (existing) return existing;
  const pending = (async () => {
    const db = await getDuckDb();
    const connection = await db.connect();
    const schema = schemaForProject(projectId);
    try {
      await connection.query(`CREATE SCHEMA IF NOT EXISTS ${quoteIdentifier(schema)};`);
      await connection.query(`SET schema ${quoteLiteral(schema)};`);
      return { connection, schema };
    } catch (error) {
      await connection.close();
      throw error;
    }
  })();
  projectConnections.set(projectId, pending);
  try {
    return await pending;
  } catch (error) {
    if (projectConnections.get(projectId) === pending) projectConnections.delete(projectId);
    throw error;
  }
}

function toResult(table: DuckDbTable, maxRows: number, totalRowsExact = true): DatabaseResultSet {
  const columns = table.schema.fields.map((field) => ({ name: field.name, type: String(field.type) }));
  const visibleCount = Math.min(table.numRows, maxRows);
  const rows: Array<Record<string, unknown>> = [];
  for (let index = 0; index < visibleCount; index += 1) {
    const row = table.get(index);
    const mapped: Record<string, unknown> = {};
    for (const column of columns) {
      const value = row?.[column.name];
      mapped[column.name] = typeof value === "bigint" ? value.toString() : value;
    }
    rows.push(mapped);
  }
  return {
    command: "SELECT",
    columns,
    rows,
    totalRows: table.numRows,
    totalRowsExact,
    affectedRows: 0,
    truncated: table.numRows > visibleCount,
  };
}

export async function openDuckDbProject(projectId: string): Promise<DatabaseRuntimeSession> {
  const { connection, schema } = await openProjectConnection(projectId);
  return {
    projectId,
    engine: DATABASE_ENGINE_PROFILES["duckdb-wasm"],
    async execute(sql: string, options: DatabaseQueryOptions = {}): Promise<DatabaseExecution> {
      if (!sql.trim()) throw new Error("Enter SQL before running a query.");
      const maxRows = Math.max(1, Math.min(options.maxRows ?? DEFAULT_RESULT_LIMIT, 2_000));
      const boundedSql = boundSimpleSelect(sql, maxRows);
      const startedAt = performance.now();
      const querySql = boundedSql ?? sql;
      let result: DuckDbTable;
      if (options.parameters?.length) {
        const statement = await connection.prepare(querySql);
        try {
          const executePrepared = statement.query.bind(statement) as (...parameters: unknown[]) => Promise<DuckDbTable>;
          result = await executePrepared(...options.parameters);
        } finally {
          await statement.close();
        }
      } else {
        result = await connection.query(querySql);
      }
      const boundedOverflow = Boolean(boundedSql && result.numRows > maxRows);
      return {
        engine: "duckdb-wasm",
        durationMs: Math.round(performance.now() - startedAt),
        results: [toResult(result, maxRows, !boundedOverflow)],
      };
    },
    async inspectSchema(): Promise<DatabaseSchemaSnapshot> {
      const [tablesResult, columnsResult] = await Promise.all([
        connection.query(`
          SELECT table_schema, table_name, table_type
          FROM information_schema.tables
          WHERE table_schema = ${quoteLiteral(schema)}
          ORDER BY table_name
        `),
        connection.query(`
          SELECT table_schema, table_name, column_name, data_type, is_nullable
          FROM information_schema.columns
          WHERE table_schema = ${quoteLiteral(schema)}
          ORDER BY table_name, ordinal_position
        `),
      ]);
      const tables = Array.from({ length: tablesResult.numRows }, (_, index) => tablesResult.get(index))
        .filter((row): row is NonNullable<typeof row> => Boolean(row))
        .map((table) => ({
          schema: String(table.table_schema),
          name: String(table.table_name),
          kind: table.table_type === "VIEW" ? "view" as const : "table" as const,
          columns: Array.from({ length: columnsResult.numRows }, (_, index) => columnsResult.get(index))
            .filter((column) => column?.table_name === table.table_name)
            .map((column) => ({
              name: String(column!.column_name),
              dataType: String(column!.data_type),
              nullable: column!.is_nullable === "YES",
              primaryKey: false,
              foreignKey: false,
            })),
        }));
      return { schemas: tables.length ? [schema] : [], tables };
    },
  };
}

export async function registerDuckDbProjectFile(
  projectId: string,
  fileName: string,
  bytes: Uint8Array,
): Promise<string> {
  const db = await getDuckDb();
  const prefix = projectId.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 16) || "project";
  const safeName = fileName.replace(/[^a-zA-Z0-9_.-]/g, "_").slice(-80) || "dataset.csv";
  const registeredName = `lycium_${prefix}_${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}_${safeName}`;
  await db.registerFileBuffer(registeredName, bytes);
  return registeredName;
}

export async function closeDuckDbProject(projectId: string): Promise<void> {
  const pending = projectConnections.get(projectId);
  if (!pending) return;
  projectConnections.delete(projectId);
  const { connection, schema } = await pending;
  try {
    await connection.query(`DROP SCHEMA IF EXISTS ${quoteIdentifier(schema)} CASCADE;`);
  } finally {
    await connection.close();
  }
}

export async function disposeDuckDb(): Promise<void> {
  const ids = [...projectConnections.keys()];
  await Promise.all(ids.map((id) => closeDuckDbProject(id)));
  if (dbPromise) {
    const db = await dbPromise;
    await db.terminate();
    dbPromise = null;
  }
  if (workerUrl) {
    URL.revokeObjectURL(workerUrl);
    workerUrl = null;
  }
}
