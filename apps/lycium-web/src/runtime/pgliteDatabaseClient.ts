import type { PGliteInterface, Results } from "@electric-sql/pglite";
import type { PGliteWorker } from "@electric-sql/pglite/worker";
import {
  boundSimpleSelect,
  DATABASE_ENGINE_PROFILES,
  type DatabaseExecution,
  type DatabaseQueryOptions,
  type DatabaseResultSet,
  type DatabaseRuntimeSession,
  type DatabaseSchemaSnapshot,
} from "./databaseRuntime";

type WorkerHandle = {
  database: PGliteWorker;
  worker: Worker;
};

const projectSessions = new Map<string, Promise<WorkerHandle>>();
const DEFAULT_RESULT_LIMIT = 500;
const WORKER_INITIALIZATION_TIMEOUT_MS = 45_000;

function mapDataType(oid: number): string {
  const commonTypes: Record<number, string> = {
    16: "boolean",
    20: "bigint",
    21: "smallint",
    23: "integer",
    25: "text",
    700: "real",
    701: "double precision",
    1043: "varchar",
    1082: "date",
    1114: "timestamp",
    1184: "timestamptz",
    1700: "numeric",
    114: "json",
    3802: "jsonb",
  };
  return commonTypes[oid] ?? `oid ${oid}`;
}

function mapResult(result: Results, maxRows: number, totalRowsExact = true): DatabaseResultSet {
  const visibleRows = result.rows.slice(0, maxRows);
  return {
    command: result.command ?? "Query",
    columns: result.fields.map((field) => ({ name: field.name, type: mapDataType(field.dataTypeID) })),
    rows: visibleRows as Array<Record<string, unknown>>,
    totalRows: result.rowCount ?? result.rows.length,
    totalRowsExact,
    affectedRows: result.affectedRows ?? 0,
    truncated: result.rows.length > visibleRows.length,
  };
}

async function createWorkerHandle(projectId: string, loadDataDir?: Blob): Promise<WorkerHandle> {
  if (typeof window === "undefined" || typeof Worker === "undefined") {
    throw new Error("The PostgreSQL browser runtime is only available in a browser.");
  }

  const { PGliteWorker } = await import("@electric-sql/pglite/worker");
  const worker = new Worker(new URL("./pgliteDatabase.worker.ts", import.meta.url), {
    type: "module",
    name: `lycium-pglite-${projectId}`,
  });
  const dataDir = `idb://lycium-database-studio-${projectId}`;
  let initializationTimeout = 0;
  let onWorkerError: ((event: ErrorEvent) => void) | undefined;
  let onWorkerMessageError: (() => void) | undefined;
  const workerFailure = new Promise<never>((_resolve, reject) => {
    onWorkerError = (event) => reject(new Error(event.message || "The PostgreSQL worker failed to load."));
    onWorkerMessageError = () => reject(new Error("The PostgreSQL worker sent an unreadable initialization response."));
    worker.addEventListener("error", onWorkerError, { once: true });
    worker.addEventListener("messageerror", onWorkerMessageError, { once: true });
  });
  const initializationTimeoutPromise = new Promise<never>((_resolve, reject) => {
    initializationTimeout = window.setTimeout(() => {
      reject(new Error("The PostgreSQL worker did not finish opening this database within 45 seconds."));
    }, WORKER_INITIALIZATION_TIMEOUT_MS);
  });

  try {
    const database = await Promise.race([
      PGliteWorker.create(worker, {
        dataDir,
        id: `lycium-db-${projectId}`,
        ...(loadDataDir ? { loadDataDir } : {}),
      }),
      workerFailure,
      initializationTimeoutPromise,
    ]);
    return { database, worker };
  } catch (error) {
    worker.terminate();
    throw error;
  } finally {
    window.clearTimeout(initializationTimeout);
    if (onWorkerError) worker.removeEventListener("error", onWorkerError);
    if (onWorkerMessageError) worker.removeEventListener("messageerror", onWorkerMessageError);
  }
}

async function openHandle(projectId: string): Promise<WorkerHandle> {
  const existing = projectSessions.get(projectId);
  if (existing) return existing;

  const pending = createWorkerHandle(projectId);
  projectSessions.set(projectId, pending);
  try {
    return await pending;
  } catch (error) {
    if (projectSessions.get(projectId) === pending) projectSessions.delete(projectId);
    throw error;
  }
}

export function createPGliteDatabaseSession(projectId: string, database: PGliteInterface): DatabaseRuntimeSession {
  return {
    projectId,
    engine: DATABASE_ENGINE_PROFILES["postgres-wasm"],
    async execute(sql: string, options: DatabaseQueryOptions = {}): Promise<DatabaseExecution> {
      const normalizedSql = sql.trim();
      if (!normalizedSql) throw new Error("Enter SQL before running a query.");
      const maxRows = Math.max(1, Math.min(options.maxRows ?? DEFAULT_RESULT_LIMIT, 2_000));
      const startedAt = performance.now();
      const boundedSql = boundSimpleSelect(normalizedSql, maxRows);
      const querySql = boundedSql ?? normalizedSql;
      const rawResults = options.parameters?.length || boundedSql
        ? [await database.query(querySql, [...(options.parameters ?? [])])]
        : await database.exec(querySql);
      return {
        engine: "postgres-wasm",
        durationMs: Math.round(performance.now() - startedAt),
        results: rawResults.map((result) => {
          const selectedResult = result as Results<Record<string, unknown>>;
          const boundedOverflow = Boolean(boundedSql && selectedResult.rows.length > maxRows);
          return mapResult(selectedResult, maxRows, !boundedOverflow);
        }),
      };
    },
    async inspectSchema(): Promise<DatabaseSchemaSnapshot> {
      const schemasResult = await database.query<{ schema_name: string }>(`
        SELECT schema_name
        FROM information_schema.schemata
        WHERE schema_name NOT LIKE 'pg_%'
          AND schema_name <> 'information_schema'
        ORDER BY schema_name
      `);
      const tableResult = await database.query<{
        table_schema: string;
        table_name: string;
        table_type: string;
      }>(`
        SELECT table_schema, table_name, table_type
        FROM information_schema.tables
        WHERE table_schema NOT LIKE 'pg_%'
          AND table_schema <> 'information_schema'
        ORDER BY table_schema, table_name
      `);
      const columnResult = await database.query<{
        table_schema: string;
        table_name: string;
        column_name: string;
        data_type: string;
        is_nullable: string;
        is_primary_key: boolean;
        is_foreign_key: boolean;
        column_default: string | null;
        is_identity: string;
        reference_schema: string | null;
        reference_table: string | null;
        reference_column: string | null;
      }>(`
        SELECT
          columns.table_schema,
          columns.table_name,
          columns.column_name,
          columns.data_type,
          columns.is_nullable,
          EXISTS (
            SELECT 1
            FROM information_schema.table_constraints AS constraints
            JOIN information_schema.key_column_usage AS keys
              ON keys.constraint_catalog = constraints.constraint_catalog
             AND keys.constraint_schema = constraints.constraint_schema
             AND keys.constraint_name = constraints.constraint_name
            WHERE constraints.constraint_type = 'PRIMARY KEY'
              AND keys.table_schema = columns.table_schema
              AND keys.table_name = columns.table_name
              AND keys.column_name = columns.column_name
          ) AS is_primary_key,
          EXISTS (
            SELECT 1
            FROM information_schema.table_constraints AS constraints
            JOIN information_schema.key_column_usage AS keys
              ON keys.constraint_catalog = constraints.constraint_catalog
             AND keys.constraint_schema = constraints.constraint_schema
             AND keys.constraint_name = constraints.constraint_name
            WHERE constraints.constraint_type = 'FOREIGN KEY'
              AND keys.table_schema = columns.table_schema
              AND keys.table_name = columns.table_name
              AND keys.column_name = columns.column_name
          ) AS is_foreign_key,
          columns.column_default,
          columns.is_identity,
          foreign_reference.table_schema AS reference_schema,
          foreign_reference.table_name AS reference_table,
          foreign_reference.column_name AS reference_column
        FROM information_schema.columns AS columns
        LEFT JOIN LATERAL (
          SELECT referenced_schema.nspname AS table_schema,
            referenced_table.relname AS table_name,
            referenced_column.attname AS column_name
          FROM pg_constraint AS constraints
          JOIN pg_class AS local_table ON local_table.oid = constraints.conrelid
          JOIN pg_namespace AS local_schema ON local_schema.oid = local_table.relnamespace
          JOIN LATERAL unnest(constraints.conkey) WITH ORDINALITY AS local_key(attnum, key_order) ON true
          JOIN pg_attribute AS local_column
            ON local_column.attrelid = local_table.oid
           AND local_column.attnum = local_key.attnum
          JOIN LATERAL unnest(constraints.confkey) WITH ORDINALITY AS referenced_key(attnum, key_order)
            ON referenced_key.key_order = local_key.key_order
          JOIN pg_class AS referenced_table ON referenced_table.oid = constraints.confrelid
          JOIN pg_namespace AS referenced_schema ON referenced_schema.oid = referenced_table.relnamespace
          JOIN pg_attribute AS referenced_column
            ON referenced_column.attrelid = referenced_table.oid
           AND referenced_column.attnum = referenced_key.attnum
          WHERE constraints.contype = 'f'
            AND local_schema.nspname = columns.table_schema
            AND local_table.relname = columns.table_name
            AND local_column.attname = columns.column_name
          LIMIT 1
        ) AS foreign_reference ON true
        WHERE columns.table_schema NOT LIKE 'pg_%'
          AND columns.table_schema <> 'information_schema'
        ORDER BY columns.table_schema, columns.table_name, columns.ordinal_position
      `);

      const tables = tableResult.rows.map((table) => ({
        schema: table.table_schema,
        name: table.table_name,
        kind: table.table_type === "VIEW" ? "view" as const : "table" as const,
        columns: columnResult.rows
          .filter((column) => column.table_schema === table.table_schema && column.table_name === table.table_name)
          .map((column) => ({
            name: column.column_name,
            dataType: column.data_type,
            nullable: column.is_nullable === "YES",
            primaryKey: column.is_primary_key,
            foreignKey: column.is_foreign_key,
            defaultExpression: column.column_default,
            identity: column.is_identity === "YES",
            reference: column.reference_schema && column.reference_table && column.reference_column
              ? { schema: column.reference_schema, table: column.reference_table, column: column.reference_column }
              : null,
          })),
      }));

      return {
        schemas: schemasResult.rows.map((row) => row.schema_name),
        tables,
      };
    },
    async exportBackup(): Promise<Blob> {
      return await database.dumpDataDir("gzip", true);
    },
  };
}

export async function openPGliteDatabaseProject(projectId: string, loadDataDir?: Blob): Promise<DatabaseRuntimeSession> {
  const existing = projectSessions.get(projectId);
  if (!existing && loadDataDir) {
    const opening = createWorkerHandle(projectId, loadDataDir);
    projectSessions.set(projectId, opening);
    try { return createPGliteDatabaseSession(projectId, (await opening).database); }
    catch (error) {
      if (projectSessions.get(projectId) === opening) projectSessions.delete(projectId);
      throw error;
    }
  }
  const handle = existing ? await existing : await openHandle(projectId);
  return createPGliteDatabaseSession(projectId, handle.database);
}

export async function exportPGliteDatabaseProject(projectId: string): Promise<Blob> {
  const handle = await openHandle(projectId);
  return await handle.database.dumpDataDir("gzip", true);
}

export async function closePGliteDatabaseProject(projectId: string): Promise<void> {
  const pending = projectSessions.get(projectId);
  if (!pending) return;
  projectSessions.delete(projectId);
  const handle = await pending;
  await handle.database.close();
  handle.worker.terminate();
}
