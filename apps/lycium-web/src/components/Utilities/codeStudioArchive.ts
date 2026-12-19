import { unzipSync } from "fflate";

export const MAX_CODE_ARCHIVE_BYTES = 10 * 1024 * 1024;
const MAX_ARCHIVE_ENTRIES = 512;

/** Bound extraction before allocating output buffers; never normalize traversal into a valid path. */
export async function readCodeArchive(file: File): Promise<Record<string, Uint8Array>> {
  if (file.size > MAX_CODE_ARCHIVE_BYTES) throw new Error("Import exceeds the 10 MiB limit.");
  let total = 0;
  let count = 0;
  const names = new Set<string>();
  return unzipSync(new Uint8Array(await file.arrayBuffer()), { filter: entry => {
    if (++count > MAX_ARCHIVE_ENTRIES) throw new Error("Archive exceeds the 512 entry limit.");
    const name = entry.name.replace(/\\/g, "/");
    if (name.startsWith("/") || /^[a-z]:/i.test(name) || name.split("/").some(part => part === ".." || part === ".")) {
      throw new Error(`Unsafe archive path: ${entry.name}`);
    }
    const key = name.toLowerCase();
    if (names.has(key)) throw new Error(`Conflicting archive path: ${name}`);
    names.add(key);
    total += entry.originalSize;
    if (!Number.isSafeInteger(total) || total > MAX_CODE_ARCHIVE_BYTES) throw new Error("Expanded archive exceeds the 10 MiB limit.");
    return true;
  } });
}
