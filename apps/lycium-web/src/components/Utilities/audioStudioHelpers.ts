export const HEADER_WIDTH = 184;
export const AUTOSAVE_DELAY_MS = 900;
export const LAST_PROJECT_KEY = "lycium-audio-studio-last-project";

export function makeId(prefix: string): string {
  const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${id}`;
}

export function formatTime(timeUs: number): string {
  const totalSeconds = Math.max(0, Math.floor(timeUs / 1_000_000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor(totalSeconds / 60) % 60;
  const seconds = totalSeconds % 60;
  const fraction = Math.floor((Math.max(0, timeUs) % 1_000_000) / 100_000);
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${fraction}` : `${minutes}:${String(seconds).padStart(2, "0")}.${fraction}`;
}

export function filenameStem(fileName: string): string { return fileName.replace(/\.[^.]+$/, "").trim() || "Audio"; }

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
