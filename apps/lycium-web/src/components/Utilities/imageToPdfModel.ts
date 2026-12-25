export type PdfPageFormat = "fit" | "a4" | "letter";
export type PdfOrientation = "portrait" | "landscape" | "auto";

/** PDF points, with aspect-preserving centered bounds. Fit retains one point per source pixel. */
export function imagePdfLayout(
  sourceWidth: number,
  sourceHeight: number,
  format: PdfPageFormat,
  orientation: PdfOrientation,
  margin: number,
) {
  if (format === "fit") return {
    pageWidth: sourceWidth + margin * 2, pageHeight: sourceHeight + margin * 2,
    x: margin, y: margin, width: sourceWidth, height: sourceHeight,
  };
  const [short, long] = format === "a4" ? [595.28, 841.89] : [612, 792];
  const landscape = orientation === "landscape" || (orientation === "auto" && sourceWidth > sourceHeight);
  const [pageWidth, pageHeight] = landscape ? [long, short] : [short, long];
  const scale = Math.min((pageWidth - 2 * margin) / sourceWidth, (pageHeight - 2 * margin) / sourceHeight);
  const width = sourceWidth * scale;
  const height = sourceHeight * scale;
  return { pageWidth, pageHeight, width, height, x: (pageWidth - width) / 2, y: (pageHeight - height) / 2 };
}
