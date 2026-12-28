/** Keep arbitrary-width resizing within the browser canvas budget used by File Converter. */
export function resizedImageDimensions(sourceWidth: number, sourceHeight: number, width: string) {
  const value = Number(width);
  if (!width.trim() || !Number.isSafeInteger(value) || value < 1 || value > 8000) throw new Error("Enter a whole width between 1 and 8,000 pixels.");
  const height = Math.max(1, Math.round(sourceHeight * value / sourceWidth));
  if (!Number.isSafeInteger(height) || value * height > 32_000_000 || height > 32767) throw new Error("Output exceeds the browser image limit. Choose a smaller width.");
  return { width: value, height };
}
