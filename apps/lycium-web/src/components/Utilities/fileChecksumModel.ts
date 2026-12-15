export const MAX_CHECKSUM_FILE_BYTES = 64 * 1024 * 1024;

export function compareSha256(expected: string, actual: string): "match" | "mismatch" | "invalid" {
  const normalized = expected.trim().toLowerCase();
  if (!/^[\da-f]{64}$/.test(normalized)) return "invalid";
  return normalized === actual.toLowerCase() ? "match" : "mismatch";
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024, index = 0;
  while (value >= 1024 && index < units.length - 1) { value /= 1024; index += 1; }
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value)} ${units[index]}`;
}
