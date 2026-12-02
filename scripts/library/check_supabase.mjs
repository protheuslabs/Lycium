import process from "node:process";

const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "").replace(/\/$/, "");
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_PUBLISHABLE_KEY ?? "";
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to check Library connectivity.");
  process.exit(1);
}
if (!/^https?:\/\//i.test(url)) {
  console.error("Supabase URL must start with http:// or https://.");
  process.exit(1);
}

try {
  const response = await fetch(`${url}/rest/v1/rpc/search_library`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ p_query: "", p_publication_id: null, p_edition_id: null, p_include_historical: false, p_result_limit: 1, p_result_offset: 0 }),
  });
  if (response.status === 404) throw new Error("Database schema is not migrated or the search function is missing.");
  if (!response.ok) throw new Error(`Supabase returned HTTP ${response.status}.`);
  const result = await response.json();
  if (!Array.isArray(result)) throw new Error("The database search function returned an unexpected response.");
  console.log(`Supabase connectivity OK (${url}); Library search RPC returned ${result.length} row(s) for an empty query.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : "Supabase connectivity check failed.");
  process.exitCode = 1;
}
