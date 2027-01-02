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

export type ImageQuarterTurn = 0 | 90 | 180 | 270;

/** Translate the rotated original image so its bounding box stays centered in page coordinates. */
export function rotatedImagePdfLayout(sourceWidth: number, sourceHeight: number, format: PdfPageFormat, orientation: PdfOrientation, margin: number, rotation: ImageQuarterTurn) {
  const sideways = rotation === 90 || rotation === 270;
  const layout = imagePdfLayout(sideways ? sourceHeight : sourceWidth, sideways ? sourceWidth : sourceHeight, format, orientation, margin);
  const { x, y, width, height } = layout;
  return {
    pageWidth: layout.pageWidth, pageHeight: layout.pageHeight,
    x: x + (rotation === 180 || rotation === 270 ? width : 0),
    y: y + (rotation === 90 || rotation === 180 ? height : 0),
    width: sideways ? height : width,
    height: sideways ? width : height,
    angle: -rotation,
  };
}
