/** Parse explicit HTTP header strings without silently coercing JSON values. */
export function parseApiHeaders(source: string): Headers {
  const parsed: unknown = source.trim() ? JSON.parse(source) : {};
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Headers must be a JSON object.");
  const headers = new Headers();
  for (const [name, value] of Object.entries(parsed)) {
    if (typeof value !== "string") throw new Error(`Header "${name}" must have a string value.`);
    headers.append(name, value);
  }
  return headers;
}

/** Empty body means no payload; spaces and line endings are valid text payloads. */
export function apiRequestBody(method: string, text: string): string | undefined {
  return method === "GET" || method === "HEAD" || text.length === 0 ? undefined : text;
}
