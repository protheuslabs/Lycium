#!/usr/bin/env node

const env = process.env;
const baseUrl = (env.NEXT_PUBLIC_SUPABASE_URL ?? env.SUPABASE_URL ?? "").replace(/\/$/, "");
const key = env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const bucket = process.argv.find((arg) => arg.startsWith("--bucket="))?.split("=")[1] ?? "library-public";
const pageSize = 100;

if (!baseUrl || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY to measure managed storage.");
  process.exit(2);
}

async function main() {
  let offset = 0;
  let bytes = 0;
  let objects = 0;
  while (true) {
    const response = await fetch(`${baseUrl}/storage/v1/object/list/${encodeURIComponent(bucket)}`, {
      method: "POST",
      headers: {
        apikey: key,
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ prefix: "", limit: pageSize, offset, sortBy: { column: "name", order: "asc" } }),
    });
    if (!response.ok) throw new Error(`Storage listing failed (${response.status}): ${(await response.text()).slice(0, 300)}`);
    const page = await response.json();
    if (!Array.isArray(page)) throw new Error("Storage listing returned an invalid response shape.");
    for (const item of page) {
      if (!item || typeof item.name !== "string") throw new Error("Storage listing contained an invalid object record.");
      const size = Number(item.metadata?.size ?? item.metadata?.contentLength ?? item.size);
      if (!Number.isSafeInteger(size) || size < 0) throw new Error(`Storage object has no valid byte size: ${item.name}`);
      bytes += size;
      objects += 1;
    }
    if (page.length < pageSize) break;
    offset += page.length;
  }

  const result = { bucket, objectCount: objects, totalBytes: bytes };
  const baseline = Number(process.argv.find((arg) => arg.startsWith("--baseline-bytes="))?.split("=")[1]);
  const maxAdditional = Number(process.argv.find((arg) => arg.startsWith("--max-additional-bytes="))?.split("=")[1]);
  if (Number.isFinite(baseline) && Number.isFinite(maxAdditional)) {
    result.baselineBytes = baseline;
    result.additionalBudgetBytes = maxAdditional;
    result.additionalBytes = bytes - baseline;
    if (bytes - baseline > maxAdditional) throw new Error(`Managed storage budget exceeded: ${bytes - baseline} additional bytes > ${maxAdditional}.`);
  }
  console.log(JSON.stringify(result));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
