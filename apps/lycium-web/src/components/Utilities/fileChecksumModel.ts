export const MAX_CHECKSUM_FILE_BYTES = 64 * 1024 * 1024;

export function compareSha256(expected: string, actual: string): "match" | "mismatch" | "invalid" {
  const normalized = expected.trim().toLowerCase();
  if (!/^[\da-f]{64}$/.test(normalized)) return "invalid";
  return normalized === actual.toLowerCase() ? "match" : "mismatch";
}

/** Reads a Lycium checksum manifest or common one-line SHA-256 sidecar formats. */
export function parseExpectedSha256Manifest(contents: string, filename?: string): string {
  const trimmed = contents.trim();
  if (!trimmed) throw new Error("The checksum file is empty.");

  if (trimmed.startsWith("{")) {
    let value: unknown;
    try {
      value = JSON.parse(trimmed);
    } catch {
      throw new Error("The JSON checksum manifest is not valid JSON.");
    }
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new Error("The JSON checksum manifest must contain an object.");
    }
    const hashes = (value as { hashes?: unknown }).hashes;
    const digest = hashes && typeof hashes === "object" && !Array.isArray(hashes)
      ? (hashes as Record<string, unknown>)["SHA-256"] ?? (hashes as Record<string, unknown>).sha256
      : (value as Record<string, unknown>).sha256;
    if (typeof digest !== "string" || !/^[\da-f]{64}$/i.test(digest.trim())) {
      throw new Error("The manifest does not contain a valid SHA-256 digest.");
    }
    return digest.trim().toLowerCase();
  }

  const lines = contents.split(/\r?\n/).filter(line => line.trim());
  const records = lines.map(line => {
    // Keep trailing spaces in names; GNU Coreutils filenames are not trimmed.
    const bsd = /^SHA256\s*\(([^\r\n]+)\)\s*=\s*([\da-f]{64})$/i.exec(line);
    if (bsd) return { digest: bsd[2]!.toLowerCase(), name: bsd[1]! };
    const standard = /^([\da-f]{64}) [ *](.+)$/i.exec(line) ?? /^([\da-f]{64})[ \t]\*?(.+)$/i.exec(line);
    if (standard) return { digest: standard[1]!.toLowerCase(), name: standard[2]! };
    const bare = /^([\da-f]{64})$/i.exec(line.trim());
    if (bare) return { digest: bare[1]!.toLowerCase(), name: null };
    throw new Error("No valid SHA-256 digest was found in the checksum file.");
  });
  if (records.length === 1) return records[0]!.digest;
  if (!filename) throw new Error("Select a file before loading a multi-file SHA-256 manifest.");
  const matching = records.filter(record => record.name?.split("/").pop() === filename);
  if (matching.length !== 1) {
    throw new Error(matching.length
      ? "Multiple checksum entries match this filename. Use an unambiguous single-file manifest."
      : "No SHA-256 entry matches the selected filename.");
  }
  return matching[0]!.digest;
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024, index = 0;
  while (value >= 1024 && index < units.length - 1) { value /= 1024; index += 1; }
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value)} ${units[index]}`;
}
