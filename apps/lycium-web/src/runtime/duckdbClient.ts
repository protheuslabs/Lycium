export type DuckDbQueryResult = {
  columns: string[];
  rows: Array<Record<string, unknown>>;
  rowCount: number;
  elapsedMs: number;
};

type DuckDbInstance = import("@duckdb/duckdb-wasm").AsyncDuckDB;

let dbPromise: Promise<DuckDbInstance> | null = null;
let workerUrl: string | null = null;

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
  } catch (err) {
    dbPromise = null;
    throw err;
  }
}

export async function registerDuckDbFile(fileName: string, bytes: Uint8Array): Promise<void> {
  const db = await getDuckDb();
  await db.registerFileBuffer(fileName, bytes);
}

export async function runDuckDbQuery(sql: string, maxRows = 500): Promise<DuckDbQueryResult> {
  const db = await getDuckDb();
  const conn = await db.connect();
  const t0 = performance.now();
  try {
    const table = await conn.query(sql);
    const columns = table.schema.fields.map(f => f.name);
    const total = table.numRows;
    const limit = Math.min(total, maxRows);
    const rows: Array<Record<string, unknown>> = [];
    for (let i = 0; i < limit; i += 1) {
      const row = table.get(i);
      const obj: Record<string, unknown> = {};
      for (const col of columns) {
        const val = row?.[col];
        obj[col] = typeof val === "bigint" ? Number(val) : val;
      }
      rows.push(obj);
    }
    return { columns, rows, rowCount: total, elapsedMs: Math.round(performance.now() - t0) };
  } finally {
    await conn.close();
  }
}
