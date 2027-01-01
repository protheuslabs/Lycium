export type FaviconShape = "square" | "rounded" | "circle";

function escapeXml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

export function faviconGlyph(glyph: string): string {
  const value = glyph.trim();
  return typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(value), part => part.segment).slice(0, 2).join("")
    : Array.from(value).slice(0, 2).join("");
}

/** Fit two initials or emoji in the square rather than clipping wide glyphs. */
export function faviconFontSize(glyph: string, size: number): number {
  const label = faviconGlyph(glyph);
  const count = typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(label)).length
    : Array.from(label).length;
  return Math.round(size * (count > 1 ? 0.38 : 0.56));
}

export function createFaviconSvg(glyph: string, background: string, foreground: string, shape: FaviconShape): string {
  const label = faviconGlyph(glyph);
  if (!label) throw new Error("Enter a letter or emoji for the icon.");
  if (!/^#[\da-f]{6}$/i.test(background) || !/^#[\da-f]{6}$/i.test(foreground)) throw new Error("Choose valid six-digit hex colors.");
  const shapeMarkup = shape === "circle" ? '<circle cx="32" cy="32" r="32"' : shape === "rounded" ? '<rect width="64" height="64" rx="14"' : '<rect width="64" height="64"';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="${escapeXml(label)} favicon">${shapeMarkup} fill="${background}"/><text x="32" y="34" text-anchor="middle" dominant-baseline="central" fill="${foreground}" font-family="system-ui,sans-serif" font-size="${faviconFontSize(label, 64)}" font-weight="700">${escapeXml(label)}</text></svg>`;
}
