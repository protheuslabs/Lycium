import { API_BASE } from "./appRuntime";

const CACHE_NAME = "lycium-lecture-narration-v1";
const MODEL = "gpt-4o-mini-tts";
const VOICE = "marin";
const MAX_CACHED_CLIPS = 300;

async function cacheRequest(text: string): Promise<Request | null> {
  if (!globalThis.crypto?.subtle || typeof location === "undefined") return null;
  const source = new TextEncoder().encode(`${MODEL}\0${VOICE}\0${text}`);
  const digest = await crypto.subtle.digest("SHA-256", source);
  const key = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  return new Request(new URL(`/.lycium-cache/lecture-narration/${key}`, location.origin));
}

async function trimCache(cache: Cache) {
  const keys = await cache.keys();
  if (keys.length <= MAX_CACHED_CLIPS) return;
  const timestamps = await Promise.all(keys.map(async request => {
    const response = await cache.match(request);
    return { request, timestamp: Number(response?.headers.get("x-lycium-cached-at") || 0) };
  }));
  timestamps.sort((left, right) => left.timestamp - right.timestamp);
  for (const item of timestamps.slice(0, keys.length - MAX_CACHED_CLIPS)) await cache.delete(item.request);
}

/** Return a cached MP3 or generate it with the authenticated server-side provider. */
export async function getLectureNarration(text: string, accessToken: string | undefined, signal?: AbortSignal): Promise<Blob> {
  const key = await cacheRequest(text);
  if (key && "caches" in globalThis) {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(key);
    if (cached) return cached.blob();
  }

  if (!accessToken) throw new Error("Sign in to generate Marin narration; no cached clip is available yet.");

  const base = API_BASE.trim().replace(/\/+$/, "");
  if (!base) throw new Error("Marin narration is not configured on this deployment. The site needs a hosted narration API URL.");
  const response = await fetch(`${base}/v1/authoring/narration`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "audio/mpeg", Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ text, voice: VOICE }),
    signal,
  });
  if (response.status === 405) throw new Error("The configured narration server does not accept speech requests. Check the hosted API URL; GitHub Pages cannot generate narration.");
  if (!response.ok) {
    const payload = await response.json().catch(() => ({})) as { detail?: unknown };
    throw new Error(typeof payload.detail === "string" ? payload.detail : `Narration generation failed (${response.status}).`);
  }
  const blob = await response.blob();
  if (!blob.size) throw new Error("The speech provider returned an empty audio clip.");
  if (key && "caches" in globalThis) {
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(key, new Response(blob, { headers: { "Content-Type": "audio/mpeg", "X-Lycium-Cached-At": String(Date.now()) } }));
      await trimCache(cache);
    } catch { /* Playback still works if browser storage is unavailable or full. */ }
  }
  return blob;
}
