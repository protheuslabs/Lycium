export type RgbColor = { r: number; g: number; b: number };
export type HarmonyMode = "complementary" | "analogous" | "triadic" | "split-complementary";
export type ColorVisionMode = "normal" | "protanopia" | "deuteranopia" | "tritanopia" | "grayscale";

export type ContrastReport = {
  ratio: number;
  aaNormal: boolean;
  aaLarge: boolean;
  aaaNormal: boolean;
  aaaLarge: boolean;
  fgLum: number;
  bgLum: number;
};

export function normalizeHex(raw: string): string | null {
  const clean = raw.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return `#${clean.split("").map(c => c + c).join("").toLowerCase()}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean.toLowerCase()}`;
  return null;
}

export function hexToRgb(hex: string): RgbColor {
  const normalized = normalizeHex(hex);
  if (!normalized) throw new Error("Enter a valid 3- or 6-digit hex color.");
  return {
    r: parseInt(normalized.slice(1, 3), 16),
    g: parseInt(normalized.slice(3, 5), 16),
    b: parseInt(normalized.slice(5, 7), 16),
  };
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}

const MACHADO_2009_DICHROMACY: Record<Exclude<ColorVisionMode, "normal" | "grayscale">, readonly number[]> = {
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.011820, 0.042940, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.303900],
};

function srgbToLinear(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(channel: number): number {
  const value = Math.max(0, Math.min(1, channel));
  return 255 * (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055);
}

/** Approximate display preview based on the Machado et al. (2009) severity-1 matrices. */
export function simulateColorVision(hex: string, mode: ColorVisionMode): string {
  const normalized = normalizeHex(hex);
  if (!normalized) throw new Error("Enter a valid 3- or 6-digit hex color.");
  const rgb = hexToRgb(normalized);
  if (mode === "normal") return normalized;
  const linear = [srgbToLinear(rgb.r), srgbToLinear(rgb.g), srgbToLinear(rgb.b)];
  if (mode === "grayscale") {
    const luminance = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
    const channel = linearToSrgb(luminance);
    return rgbToHex({ r: channel, g: channel, b: channel });
  }
  const matrix = MACHADO_2009_DICHROMACY[mode];
  const [r, g, b] = [0, 1, 2].map((row) => linearToSrgb(
    matrix[row * 3] * linear[0] + matrix[row * 3 + 1] * linear[1] + matrix[row * 3 + 2] * linear[2],
  ));
  return rgbToHex({ r, g, b });
}

export function rgbToHsl({ r, g, b }: RgbColor): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: Math.round(l * 100) };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { h: Math.round((h / 6) * 360) % 360, s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function hslToRgb(h: number, s: number, l: number): RgbColor {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;
  if (sn === 0) {
    const v = Math.round(ln * 255);
    return { r: v, g: v, b: v };
  }
  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return {
    r: Math.round(hue2rgb(hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(hn) * 255),
    b: Math.round(hue2rgb(hn - 1 / 3) * 255),
  };
}

/** WCAG 2.1 exact relative luminance. */
export function relativeLuminance(rgb: RgbColor): number {
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

export function computeContrast(fgHex: string, bgHex: string): ContrastReport {
  const fgLum = relativeLuminance(hexToRgb(fgHex));
  const bgLum = relativeLuminance(hexToRgb(bgHex));
  const bright = Math.max(fgLum, bgLum);
  const dark = Math.min(fgLum, bgLum);
  const ratio = (bright + 0.05) / (dark + 0.05);
  return {
    ratio,
    aaNormal: ratio >= 4.5,
    aaLarge: ratio >= 3,
    aaaNormal: ratio >= 7,
    aaaLarge: ratio >= 4.5,
    fgLum,
    bgLum,
  };
}

export function generateHarmonyPalette(baseHex: string, mode: HarmonyMode): string[] {
  const hsl = rgbToHsl(hexToRgb(baseHex));
  const offsets: Record<HarmonyMode, number[]> = {
    complementary: [0, 180],
    analogous: [-30, 0, 30, 60],
    triadic: [0, 120, 240],
    "split-complementary": [0, 150, 210],
  };
  return offsets[mode].map(delta => delta === 0 ? rgbToHex(hexToRgb(baseHex)) : rgbToHex(hslToRgb(hsl.h + delta, hsl.s, hsl.l)));
}

/** Suggest a nearby foreground along a tint/shade path while satisfying actual WCAG AA. */
export function suggestAaForeground(fg: string, bg: string): string | null {
  if (computeContrast(fg, bg).aaNormal) return null;
  const original = hexToRgb(fg);
  for (let step = 1; step <= 255; step++) {
    for (const target of [0, 255]) {
      const candidate = rgbToHex({
        r: original.r + (target - original.r) * step / 255,
        g: original.g + (target - original.g) * step / 255,
        b: original.b + (target - original.b) * step / 255,
      });
      if (computeContrast(candidate, bg).aaNormal) return candidate;
    }
  }
  return null;
}
