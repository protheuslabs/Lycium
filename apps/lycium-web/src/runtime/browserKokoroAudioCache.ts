import type { NarratedSegment } from "./browserKokoroNarration";

const CACHE_NAME = "lycium-speech-kokoro-v1";
const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";
const MAX_CACHED_SEGMENTS = 180;
const MAX_CACHED_AUDIO_BYTES = 64 * 1024 * 1024;

export async function createKokoroCacheKey(text: string, voice: string, speed: number, backend: string, precision: string) {
  if (!globalThis.crypto?.subtle || typeof location === "undefined") return null;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${MODEL_ID}\0${voice}\0${speed}\0${backend}\0${precision}\0${text}`));
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  return new Request(new URL(`/.lycium-cache/kokoro/${hash}`, location.origin));
}

export async function readCachedKokoroSegment(key: Request): Promise<NarratedSegment | null> {
  if (!("caches" in globalThis)) return null;
  try {
    const cache = await caches.open(CACHE_NAME);
    const saved = await cache.match(key);
    if (!saved) return null;
    const durationSeconds = Number(saved.headers.get("x-lycium-duration-seconds"));
    if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
      await cache.delete(key);
      return null;
    }
    const generationMs = Number(saved.headers.get("x-lycium-generation-ms") ?? 0);
    return {
      audio: await saved.blob(), durationSeconds,
      generationMs: Number.isFinite(generationMs) && generationMs > 0 ? generationMs : 0,
      queueWaitMs: 0, audioPackMs: 0,
      device: saved.headers.get("x-lycium-device") === "webgpu" ? "webgpu" : "wasm",
      precision: saved.headers.get("x-lycium-precision") || "q8", cached: true,
    };
  } catch {
    // Cache access is opportunistic; local inference remains available.
    return null;
  }
}

export function writeCachedKokoroSegment(key: Request, segment: NarratedSegment) {
  if (!("caches" in globalThis)) return;
  void (async () => {
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(key, new Response(segment.audio, { headers: {
        "content-type": segment.audio.type || "audio/wav",
        "x-lycium-cached-at": String(Date.now()),
        "x-lycium-duration-seconds": String(segment.durationSeconds),
        "x-lycium-device": segment.device,
        "x-lycium-precision": segment.precision,
        "x-lycium-audio-bytes": String(segment.audio.size),
        "x-lycium-generation-ms": String(segment.generationMs),
        "x-lycium-queue-wait-ms": String(segment.queueWaitMs),
        "x-lycium-audio-pack-ms": String(segment.audioPackMs),
      } }));
      await trimCache(cache);
    } catch {
      // Quota failures must not discard successfully generated audio.
    }
  })();
}

async function trimCache(cache: Cache) {
  const keys = await cache.keys();
  const entries = await Promise.all(keys.map(async request => {
    const response = await cache.match(request);
    const bytes = Number(response?.headers.get("x-lycium-audio-bytes") ?? 0) || (await response?.blob())?.size || 0;
    return { request, timestamp: Number(response?.headers.get("x-lycium-cached-at") ?? 0), bytes };
  }));
  entries.sort((left, right) => left.timestamp - right.timestamp);
  let totalBytes = entries.reduce((total, entry) => total + entry.bytes, 0);
  let count = entries.length;
  for (const entry of entries) {
    if (count <= MAX_CACHED_SEGMENTS && totalBytes <= MAX_CACHED_AUDIO_BYTES) break;
    await cache.delete(entry.request);
    count -= 1;
    totalBytes -= entry.bytes;
  }
}
