export function sanitizeSqlTableName(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "");
  if (!base) return "dataset";
  return /^[0-9]/.test(base) ? `t_${base}` : base;
}

export function buildTableLoadSql(fileName: string, tableName: string): string {
  const lower = fileName.toLowerCase();
  const safeFile = fileName.replace(/'/g, "''");
  if (lower.endsWith(".json")) {
    return `CREATE OR REPLACE TABLE ${tableName} AS SELECT * FROM read_json_auto('${safeFile}');`;
  }
  if (lower.endsWith(".parquet")) {
    return `CREATE OR REPLACE TABLE ${tableName} AS SELECT * FROM read_parquet('${safeFile}');`;
  }
  return `CREATE OR REPLACE TABLE ${tableName} AS SELECT * FROM read_csv_auto('${safeFile}');`;
}

export function rowsToCsv(columns: readonly string[], rows: ReadonlyArray<Record<string, unknown>>): string {
  const escape = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [columns.map(escape).join(","), ...rows.map(r => columns.map(c => escape(r[c])).join(","))].join("\n");
}
