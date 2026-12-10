export type RedactionMode = "blackout" | "pixelate";
export type CropPreset = "free" | "16:9" | "4:3" | "1:1" | "4:5";
export type ImageExportFormat = "image/png" | "image/webp";

export type RedactionBox = {
  id: string;
  x: number; // normalized 0..1 relative to cropped image
  y: number;
  width: number;
  height: number;
  mode: RedactionMode;
};

export type CropRegion = {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  outWidth: number;
  outHeight: number;
};

const ASPECT_RATIOS: Record<Exclude<CropPreset, "free">, number> = {
  "16:9": 16 / 9,
  "4:3": 4 / 3,
  "1:1": 1,
  "4:5": 4 / 5,
};

/** Computes a centered crop box matching the chosen preset and bounded output width. */
export function computeCropAndScale(
  naturalWidth: number,
  naturalHeight: number,
  preset: CropPreset,
  maxWidth: number,
): CropRegion {
  if (!(naturalWidth > 0 && naturalHeight > 0)) {
    throw new Error("Image dimensions must be positive.");
  }
  let sx = 0;
  let sy = 0;
  let sw = naturalWidth;
  let sh = naturalHeight;
  if (preset !== "free") {
    const target = ASPECT_RATIOS[preset];
    const current = naturalWidth / naturalHeight;
    if (current > target) {
      sw = Math.round(naturalHeight * target);
      sx = Math.round((naturalWidth - sw) / 2);
    } else if (current < target) {
      sh = Math.round(naturalWidth / target);
      sy = Math.round((naturalHeight - sh) / 2);
    }
  }
  const safeMax = Number.isFinite(maxWidth) && maxWidth > 16 ? Math.min(4096, Math.round(maxWidth)) : sw;
  const scale = sw > safeMax ? safeMax / sw : 1;
  return {
    sx,
    sy,
    sw,
    sh,
    outWidth: Math.max(1, Math.round(sw * scale)),
    outHeight: Math.max(1, Math.round(sh * scale)),
  };
}

export function normalizeRect(x1: number, y1: number, x2: number, y2: number): { x: number; y: number; width: number; height: number } {
  const left = Math.max(0, Math.min(1, Math.min(x1, x2)));
  const top = Math.max(0, Math.min(1, Math.min(y1, y2)));
  const right = Math.max(0, Math.min(1, Math.max(x1, x2)));
  const bottom = Math.max(0, Math.min(1, Math.max(y1, y2)));
  return { x: left, y: top, width: right - left, height: bottom - top };
}
