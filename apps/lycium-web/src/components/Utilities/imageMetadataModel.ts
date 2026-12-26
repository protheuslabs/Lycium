export const MAX_IMAGE_METADATA_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_IMAGE_METADATA_PIXELS = 24_000_000;

export function validateImageSelection(type: string, size: number): void {
  if (!["image/png", "image/jpeg", "image/webp"].includes(type.toLowerCase())) throw new Error("Choose a JPEG, PNG, or WebP image.");
  if (!Number.isFinite(size) || size < 0 || size > MAX_IMAGE_METADATA_FILE_BYTES) throw new Error("Choose an image no larger than 20 MiB.");
}

export function aspectRatioLabel(width: number, height: number): string {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) return "—";
  const gcd = (a: number, b: number): number => b ? gcd(b, a % b) : a;
  const divisor = gcd(width, height);
  return `${width / divisor}:${height / divisor}`;
}

/** Reject animations before a single-frame canvas re-encode can silently discard them. */
export async function rejectAnimatedImage(file: Blob): Promise<void> {
  const type = file.type.toLowerCase();
  if (type !== "image/png" && type !== "image/webp") return;
  const view = new DataView(await file.arrayBuffer());
  const tag = (offset: number) => String.fromCharCode(...Array.from({ length: 4 }, (_, i) => view.getUint8(offset + i)));
  if (type === "image/png" && view.byteLength >= 8 && view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a) {
    for (let offset = 8; offset + 12 <= view.byteLength;) {
      const length = view.getUint32(offset);
      if (offset + 12 + length > view.byteLength) break;
      if (tag(offset + 4) === "acTL") throw new Error("Animated PNG images are not supported; choose a still image.");
      offset += length + 12;
    }
  } else if (type === "image/webp" && view.byteLength >= 12 && tag(0) === "RIFF" && tag(8) === "WEBP") {
    for (let offset = 12; offset + 8 <= view.byteLength;) {
      const length = view.getUint32(offset + 4, true);
      if (offset + 8 + length > view.byteLength) break;
      const kind = tag(offset);
      if (kind === "ANIM" || kind === "ANMF" || (kind === "VP8X" && length >= 1 && (view.getUint8(offset + 8) & 2))) throw new Error("Animated WebP images are not supported; choose a still image.");
      offset += length + 8 + (length % 2);
    }
  }
}
