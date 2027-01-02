export type RedactionMode = "blackout" | "pixelate";
export type CropPreset = "free" | "16:9" | "4:3" | "1:1" | "4:5";
export type ImageExportFormat = "image/png" | "image/webp";

export type RedactionBox = {
  id: string;
  x: number; // source image pixel coordinate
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
      sw = Math.max(1, Math.round(naturalHeight * target));
      sx = Math.round((naturalWidth - sw) / 2);
    } else if (current < target) {
      sh = Math.max(1, Math.round(naturalWidth / target));
      sy = Math.round((naturalHeight - sh) / 2);
    }
  }
  const safeMax = Number.isFinite(maxWidth) && maxWidth > 16 ? Math.min(4096, Math.round(maxWidth)) : Math.min(sw, 4096);
  const scale = Math.min(1, safeMax / sw, 4096 / sh);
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

type Rect = { x: number; y: number; width: number; height: number };

/** Redactions are anchored to source pixels, not the current crop. */
export function cropRectToSource(box: Rect, crop: CropRegion): Rect {
  return { x: crop.sx + box.x * crop.sw, y: crop.sy + box.y * crop.sh, width: box.width * crop.sw, height: box.height * crop.sh };
}

/** Intersect with the current crop before scaling to avoid shifting sensitive regions. */
export function sourceRectToCrop(box: Rect, crop: CropRegion): Rect | null {
  const left = Math.max(crop.sx, box.x);
  const top = Math.max(crop.sy, box.y);
  const right = Math.min(crop.sx + crop.sw, box.x + box.width);
  const bottom = Math.min(crop.sy + crop.sh, box.y + box.height);
  if (right <= left || bottom <= top) return null;
  return { x: (left - crop.sx) / crop.sw, y: (top - crop.sy) / crop.sh, width: (right - left) / crop.sw, height: (bottom - top) / crop.sh };
}

/** Render weaker mosaic layers first, so a later overlap cannot overwrite opaque coverage. */
export function orderRedactionLayers<T extends { mode: RedactionMode }>(boxes: readonly T[]): T[] {
  return [...boxes.filter(box => box.mode === "pixelate"), ...boxes.filter(box => box.mode === "blackout")];
}
