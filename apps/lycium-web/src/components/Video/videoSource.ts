export function secondsValue(value?: number | string): number | null {
  const parsed = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : null;
}

export function youtubeVideoId(url: string): string | null {
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "https:") return null;
    const hostname = parsedUrl.hostname.replace(/^www\./, "");
    if (hostname === "youtu.be") { const id = parsedUrl.pathname.split("/").filter(Boolean)[0] ?? ""; return /^[\w-]{11}$/.test(id) ? id : null; }
    if (hostname !== "youtube.com" && hostname !== "m.youtube.com") return null;
    if (parsedUrl.pathname === "/watch") { const id = parsedUrl.searchParams.get("v") ?? ""; return /^[\w-]{11}$/.test(id) ? id : null; }
    const parts = parsedUrl.pathname.split("/").filter(Boolean);
    const id = parts[0] === "embed" || parts[0] === "shorts" ? parts[1] ?? "" : "";
    return /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function isDirectVideoUrl(url: string): boolean {
  try { if (new URL(url).protocol !== "https:") return false; } catch { return false; }
  return /\.(mp4|webm|ogg|ogv|mov|m4v)(?:$|[?#])/i.test(url);
}

export function isSupportedVideoUrl(url: string): boolean { return isDirectVideoUrl(url) || youtubeVideoId(url) !== null; }

export function isValidVideoReference(value: unknown): value is VideoReference {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const reference = value as Record<string, unknown>;
  const start = reference.startSeconds, end = reference.endSeconds;
  if (typeof reference.url !== "string" || reference.url.length > 2048 || !isSupportedVideoUrl(reference.url) || (reference.title !== undefined && (typeof reference.title !== "string" || reference.title.length > 300)) || !["full", "position", "excerpt"].includes(String(reference.mode))) return false;
  if (start !== undefined && (typeof start !== "number" || !Number.isFinite(start) || start < 0 || start > 86_400)) return false;
  if (end !== undefined && (typeof end !== "number" || !Number.isFinite(end) || end < 0 || end > 86_400)) return false;
  if (reference.mode === "excerpt" && (end === undefined || (start ?? 0) >= end)) return false;
  if (reference.transcript !== undefined && (typeof reference.transcript !== "string" || reference.transcript.length > 100_000)) return false;
  if (reference.transcriptUrl !== undefined && (typeof reference.transcriptUrl !== "string" || reference.transcriptUrl.length > 2048 || !isHttpsUrl(reference.transcriptUrl))) return false;
  if (reference.captionTracks !== undefined && (!Array.isArray(reference.captionTracks) || reference.captionTracks.length > 20 || reference.captionTracks.some(track => !track || typeof track !== "object" || typeof track.src !== "string" || track.src.length > 2048 || !isHttpsUrl(track.src) || !/\.vtt(?:$|[?#])/i.test(track.src) || typeof track.label !== "string" || !track.label.trim() || track.label.length > 100 || typeof track.language !== "string" || !/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(track.language) || (track.default !== undefined && typeof track.default !== "boolean")))) return false;
  if (reference.chapters !== undefined) {
    if (!Array.isArray(reference.chapters) || reference.chapters.length > 200) return false;
    let previous = -1;
    for (const chapter of reference.chapters) {
      if (!chapter || typeof chapter !== "object" || typeof chapter.startSeconds !== "number" || !Number.isFinite(chapter.startSeconds) || chapter.startSeconds < (typeof start === "number" ? start : 0) || chapter.startSeconds > 86_400 || typeof chapter.title !== "string" || !chapter.title.trim() || chapter.title.length > 200 || chapter.startSeconds <= previous || (typeof end === "number" && chapter.startSeconds >= end)) return false;
      previous = chapter.startSeconds;
    }
  }
  return true;
}

function isHttpsUrl(value: string): boolean { try { return new URL(value).protocol === "https:"; } catch { return false; } }

export function videoUrlWithClip(url: string, clip?: { startSeconds?: number | string; endSeconds?: number | string }): string {
  const startSeconds = secondsValue(clip?.startSeconds);
  const endSeconds = secondsValue(clip?.endSeconds);
  if (startSeconds === null && endSeconds === null) return url;
  try {
    const parsedUrl = new URL(url);
    const youtubeId = youtubeVideoId(url);
    if (youtubeId) {
      const embedUrl = new URL(`https://www.youtube.com/embed/${youtubeId}`);
      if (startSeconds !== null) embedUrl.searchParams.set("start", String(startSeconds));
      if (endSeconds !== null && (startSeconds === null || endSeconds > startSeconds)) embedUrl.searchParams.set("end", String(endSeconds));
      return embedUrl.toString();
    }
    parsedUrl.hash = `t=${startSeconds ?? 0}${endSeconds !== null ? `,${endSeconds}` : ""}`;
    return parsedUrl.toString();
  } catch {
    return url;
  }
}

export function formatPlaybackTime(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
export type VideoReference = {
  url: string;
  title?: string;
  mode: "full" | "position" | "excerpt";
  startSeconds?: number;
  endSeconds?: number;
  transcript?: string;
  transcriptUrl?: string;
  captionTracks?: { src: string; label: string; language: string; default?: boolean }[];
  chapters?: { startSeconds: number; title: string }[];
};
