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
