export const MAX_CHECKSUM_FILE_BYTES = 64 * 1024 * 1024;

export function compareDigest(expected: string, actual: string, hexLength: 64 | 128): "match" | "mismatch" | "invalid" {
  const normalized = expected.trim().toLowerCase();
  if (normalized.length !== hexLength || !/^[\da-f]+$/.test(normalized)) return "invalid";
  return normalized === actual.toLowerCase() ? "match" : "mismatch";
}

export function compareSha256(expected: string, actual: string): "match" | "mismatch" | "invalid" {
  return compareDigest(expected, actual, 64);
}

/** Reads a Lycium checksum manifest or common one-line SHA-256 sidecar formats. */
export function parseExpectedSha256Manifest(contents: string): string {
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

  const lines = trimmed.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (lines.length !== 1) throw new Error("Use a one-file SHA-256 sidecar or a Lycium JSON checksum manifest.");
  const line = lines[0]!;
  const standard = line.match(/^(?:SHA256\s*\([^\r\n]*\)\s*=\s*)?([\da-f]{64})(?:\s+\*?.*)?$/i);
  if (!standard) throw new Error("No valid SHA-256 digest was found in the checksum file.");
  return standard[1]!.toLowerCase();
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024, index = 0;
  while (value >= 1024 && index < units.length - 1) { value /= 1024; index += 1; }
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value)} ${units[index]}`;
}
