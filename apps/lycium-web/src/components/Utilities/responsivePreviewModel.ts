export type PreviewViewport = { width: number; height: number };
export const PREVIEW_VIEWPORT_BOUNDS = { minWidth: 240, maxWidth: 1920, minHeight: 320, maxHeight: 1440 } as const;

export function normalizePreviewUrl(input: string, baseOrigin: string): string {
  const value = input.trim();
  if (!value) throw new Error("Enter a page URL to preview.");
  if (value.length > 2048) throw new Error("Keep the preview URL under 2,048 characters.");
  let target: URL;
  try {
    const hostWithPort = /^(?:localhost|[a-z\d-]+(?:\.[a-z\d-]+)+):\d+(?:[/?#]|$)/i.test(value);
    const explicitProtocol = !hostWithPort && /^[a-z][a-z\d+.-]*:/i.test(value);
    const address = explicitProtocol || value.startsWith("/") || value.startsWith(".") ? value : `https://${value}`;
    target = new URL(address, baseOrigin);
  } catch { throw new Error("Enter a valid web address or local path."); }
  if (target.protocol !== "https:" && target.protocol !== "http:") throw new Error("Preview only supports HTTP(S) pages and local paths.");
  if (target.username || target.password) throw new Error("URLs containing credentials are not allowed.");
  return target.href;
}

export function validateViewport(width: number, height: number): PreviewViewport {
  if (!Number.isInteger(width) || width < PREVIEW_VIEWPORT_BOUNDS.minWidth || width > PREVIEW_VIEWPORT_BOUNDS.maxWidth) throw new Error(`Width must be a whole number from ${PREVIEW_VIEWPORT_BOUNDS.minWidth} to ${PREVIEW_VIEWPORT_BOUNDS.maxWidth} pixels.`);
  if (!Number.isInteger(height) || height < PREVIEW_VIEWPORT_BOUNDS.minHeight || height > PREVIEW_VIEWPORT_BOUNDS.maxHeight) throw new Error(`Height must be a whole number from ${PREVIEW_VIEWPORT_BOUNDS.minHeight} to ${PREVIEW_VIEWPORT_BOUNDS.maxHeight} pixels.`);
  return { width, height };
}
