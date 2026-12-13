export type DatabaseEngineId = "postgres-wasm" | "duckdb-wasm";

export type DatabaseEngineProfile = {
  id: DatabaseEngineId;
  label: string;
  dialect: "postgresql" | "duckdb";
  purpose: string;
  supportsTransactions: boolean;
  supportsForeignKeys: boolean;
  supportsIndexedDbPersistence: boolean;
};

export const DATABASE_ENGINE_PROFILES: Record<DatabaseEngineId, DatabaseEngineProfile> = {
  "postgres-wasm": {
    id: "postgres-wasm",
    label: "PostgreSQL · PGlite",
    dialect: "postgresql",
    purpose: "Relational database design and management",
    supportsTransactions: true,
    supportsForeignKeys: true,
    supportsIndexedDbPersistence: true,
  },
  "duckdb-wasm": {
    id: "duckdb-wasm",
    label: "DuckDB-WASM",
    dialect: "duckdb",
    purpose: "Analytical SQL over local datasets",
    supportsTransactions: true,
    supportsForeignKeys: false,
    supportsIndexedDbPersistence: false,
  },
};

export type DatabaseColumnInfo = {
  name: string;
  dataType: string;
  nullable: boolean;
  primaryKey: boolean;
  foreignKey: boolean;
  defaultExpression?: string | null;
  identity?: boolean;
  reference?: { schema: string; table: string; column: string } | null;
};

export type DatabaseTableInfo = {
  schema: string;
  name: string;
  kind: "table" | "view";
  columns: DatabaseColumnInfo[];
};

export type DatabaseSchemaSnapshot = {
  schemas: string[];
  tables: DatabaseTableInfo[];
};

export type DatabaseResultSet = {
  command: string;
  columns: Array<{ name: string; type: string }>;
  rows: Array<Record<string, unknown>>;
  totalRows: number;
  totalRowsExact: boolean;
  affectedRows: number;
  truncated: boolean;
};

export type DatabaseExecution = {
  engine: DatabaseEngineId;
  durationMs: number;
  results: DatabaseResultSet[];
};

export type DatabaseQueryOptions = {
  maxRows?: number;
  parameters?: readonly unknown[];
};

export interface DatabaseRuntimeSession {
  readonly projectId: string;
  readonly engine: DatabaseEngineProfile;
  execute(sql: string, options?: DatabaseQueryOptions): Promise<DatabaseExecution>;
  inspectSchema(): Promise<DatabaseSchemaSnapshot>;
  exportBackup?(): Promise<Blob>;
}

export function quotePostgresIdentifier(identifier: string): string {
  return `"${identifier.replaceAll('"', '""')}"`;
}

export function boundSimpleSelect(sql: string, maxRows: number): string | null {
  const statement = sql.trim().replace(/;\s*$/, "");
  if (!/^SELECT\b/i.test(statement) || /;/.test(statement) || /\bFOR\s+(UPDATE|SHARE)\b/i.test(statement)) return null;
  return `SELECT * FROM (${statement}) AS lycium_bounded_result LIMIT ${Math.max(1, Math.floor(maxRows)) + 1};`;
}

export function formatDatabaseValue(value: unknown): string {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    try {
      return JSON.stringify(value) ?? String(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}
