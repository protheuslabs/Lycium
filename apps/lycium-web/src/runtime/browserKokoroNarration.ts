export type KokoroProgress = {
  phase: "loading-model" | "generating" | "ready";
  progress?: number;
  file?: string;
  device?: "webgpu" | "wasm";
};

export type NarratedSegment = {
  audio: Blob;
  durationSeconds: number;
  generationMs: number;
  device: "webgpu" | "wasm";
  cached: boolean;
};

export type RuntimeNarrationSource = {
  id: string;
  generate: typeof getBrowserKokoroNarration;
};

type WorkerResponse =
  | { type: "loading"; progress?: { status?: string; file?: string; progress?: number } }
  | { type: "ready"; device: "webgpu" | "wasm"; modelLoadMs: number }
  | { type: "audio"; id: number; audio: Blob; durationSeconds: number; generationMs: number; device: "webgpu" | "wasm" }
  | { type: "error"; id?: number; message: string };

type PendingRequest = {
  resolve: (segment: NarratedSegment) => void;
  reject: (error: Error) => void;
  signal?: AbortSignal;
  onAbort: () => void;
  onProgress?: (progress: KokoroProgress) => void;
  timeoutId: ReturnType<typeof setTimeout>;
};

type InFlightGeneration = {
  promise: Promise<NarratedSegment>;
  controller: AbortController;
  consumers: number;
  settled: boolean;
  progressSubscribers: Set<(progress: KokoroProgress) => void>;
};

const CACHE_NAME = "lycium-lecture-kokoro-v1";
const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";
const VOICE = "af_bella";
const MAX_CACHED_SEGMENTS = 180;
const MAX_CACHED_AUDIO_BYTES = 64 * 1024 * 1024;
const GENERATION_TIMEOUT_MS = 90_000;
let worker: Worker | null = null;
let nextId = 0;
const pending = new Map<number, PendingRequest>();
const inFlight = new Map<string, InFlightGeneration>();

async function cacheKey(text: string) {
  if (!globalThis.crypto?.subtle || typeof location === "undefined") return null;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${MODEL_ID}\0${VOICE}\0${text}`));
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  return new Request(new URL(`/.lycium-cache/kokoro/${hash}`, location.origin));
}

async function trimCache(cache: Cache) {
  const keys = await cache.keys();
  const entries = await Promise.all(keys.map(async request => {
    const response = await cache.match(request);
    const audioBytes = Number(response?.headers.get("x-lycium-audio-bytes") ?? 0);
    return {
      request,
      timestamp: Number(response?.headers.get("x-lycium-cached-at") ?? 0),
      bytes: audioBytes > 0 ? audioBytes : (await response?.blob())?.size ?? 0,
    };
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

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL("./lectureNarration.worker.ts", import.meta.url), { type: "module", name: "lycium-kokoro-narration" });
  worker.addEventListener("message", (event: MessageEvent<WorkerResponse>) => {
    const message = event.data;
    if (message.type === "loading") {
      for (const request of pending.values()) request.onProgress?.({
        phase: "loading-model",
        progress: message.progress?.progress,
        file: message.progress?.file,
      });
      return;
    }
    if (message.type === "ready") {
      for (const request of pending.values()) request.onProgress?.({ phase: "ready", device: message.device });
      return;
    }
    if (message.type === "audio") {
      const request = pending.get(message.id);
      if (!request) return;
      pending.delete(message.id);
      clearTimeout(request.timeoutId);
      request.signal?.removeEventListener("abort", request.onAbort);
      request.onProgress?.({ phase: "ready", device: message.device });
      request.resolve({
        audio: message.audio,
        durationSeconds: message.durationSeconds,
        generationMs: message.generationMs,
        device: message.device,
        cached: false,
      });
      return;
    }
    const request = message.id === undefined ? undefined : pending.get(message.id);
    if (!request) return;
    pending.delete(message.id!);
    clearTimeout(request.timeoutId);
    request.signal?.removeEventListener("abort", request.onAbort);
    request.reject(new Error(message.message));
  });
  worker.addEventListener("error", event => {
    for (const request of pending.values()) {
      clearTimeout(request.timeoutId);
      request.reject(new Error(event.message || "The local narration worker stopped."));
    }
    pending.clear();
    worker?.terminate();
    worker = null;
  });
  return worker;
}

function generateInWorker(text: string, signal?: AbortSignal, onProgress?: (progress: KokoroProgress) => void, priority = 0) {
  const id = ++nextId;
  const activeWorker = getWorker();
  return new Promise<NarratedSegment>((resolve, reject) => {
    const onAbort = () => {
      const request = pending.get(id);
      if (request) clearTimeout(request.timeoutId);
      activeWorker.postMessage({ type: "cancel", id });
      pending.delete(id);
      reject(new DOMException("Narration request was cancelled.", "AbortError"));
    };
    if (signal?.aborted) {
      onAbort();
      return;
    }
    const timeoutId = setTimeout(() => {
      pending.delete(id);
      signal?.removeEventListener("abort", onAbort);
      activeWorker.postMessage({ type: "cancel", id });
      reject(new Error("Local narration took too long to generate. Using browser speech."));
    }, GENERATION_TIMEOUT_MS);
    pending.set(id, { resolve, reject, signal, onAbort, onProgress, timeoutId });
    signal?.addEventListener("abort", onAbort, { once: true });
    activeWorker.postMessage({ type: "generate", id, text, voice: VOICE, priority });
  });
}

/** Generates one sentence on-device. The worker stays warm; audio is cached locally. */
export async function getBrowserKokoroNarration(
  text: string,
  options: { signal?: AbortSignal; priority?: number; onProgress?: (progress: KokoroProgress) => void } = {},
): Promise<NarratedSegment> {
  const script = text.trim();
  if (!script) throw new Error("This lecture sentence is empty.");
  if (options.signal?.aborted) throw new DOMException("Narration request was cancelled.", "AbortError");
  const key = await cacheKey(script).catch(() => null);
  if (key && "caches" in globalThis) {
    try {
      const cache = await caches.open(CACHE_NAME);
      const saved = await cache.match(key);
      if (saved) {
        const duration = Number(saved.headers.get("x-lycium-duration-seconds"));
        const generationMs = Number(saved.headers.get("x-lycium-generation-ms") ?? 0);
        const device = saved.headers.get("x-lycium-device") === "webgpu" ? "webgpu" : "wasm";
        if (Number.isFinite(duration) && duration > 0) return {
          audio: await saved.blob(),
          durationSeconds: duration,
          generationMs: Number.isFinite(generationMs) && generationMs > 0 ? generationMs : 0,
          device,
          cached: true,
        };
        await cache.delete(key);
      }
    } catch {
      // Storage restrictions should disable the cache, not local inference.
    }
  }
  if (options.signal?.aborted) throw new DOMException("Narration request was cancelled.", "AbortError");

  const requestKey = key?.url ?? `${VOICE}\0${script}`;
  let flight = inFlight.get(requestKey);
  if (flight?.controller.signal.aborted) {
    inFlight.delete(requestKey);
    flight = undefined;
  }
  if (!flight) {
    const controller = new AbortController();
    const created: InFlightGeneration = {
      controller,
      consumers: 0,
      settled: false,
      progressSubscribers: new Set(),
      promise: undefined as unknown as Promise<NarratedSegment>,
    };
    created.promise = generateInWorker(script, controller.signal, progress => {
      for (const subscriber of created.progressSubscribers) subscriber(progress);
    }, options.priority).then(async segment => {
      if (key && "caches" in globalThis) {
        try {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(key, new Response(segment.audio, { headers: {
            "content-type": segment.audio.type || "audio/wav",
            "x-lycium-cached-at": String(Date.now()),
            "x-lycium-duration-seconds": String(segment.durationSeconds),
            "x-lycium-device": segment.device,
            "x-lycium-audio-bytes": String(segment.audio.size),
            "x-lycium-generation-ms": String(segment.generationMs),
          } }));
          await trimCache(cache);
        } catch {
          // Browser storage is opportunistic; a quota/cache failure must not
          // discard audio that has already been generated successfully.
        }
      }
      return segment;
    });
    flight = created;
    inFlight.set(requestKey, flight);
    void flight.promise.then(() => {
      flight!.settled = true;
      if (inFlight.get(requestKey) === flight) inFlight.delete(requestKey);
    }, () => {
      flight!.settled = true;
      if (inFlight.get(requestKey) === flight) inFlight.delete(requestKey);
    });
  }

  return new Promise<NarratedSegment>((resolve, reject) => {
    if (options.signal?.aborted) {
      reject(new DOMException("Narration request was cancelled.", "AbortError"));
      return;
    }
    flight!.consumers += 1;
    if (options.onProgress) flight!.progressSubscribers.add(options.onProgress);
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      options.signal?.removeEventListener("abort", onAbort);
      if (options.onProgress) flight!.progressSubscribers.delete(options.onProgress);
      flight!.consumers -= 1;
      if (flight!.consumers === 0 && !flight!.settled) flight!.controller.abort();
    };
    const onAbort = () => {
      release();
      reject(new DOMException("Narration request was cancelled.", "AbortError"));
    };
    options.signal?.addEventListener("abort", onAbort, { once: true });
    flight!.promise.then(value => { release(); resolve(value); }, error => { release(); reject(error); });
  });
}

export function narrationModelInfo() {
  return { id: MODEL_ID, voice: VOICE, estimatedModelBytes: 92_400_000 };
}

export const browserKokoroNarrationSource: RuntimeNarrationSource = {
  id: "kokoro-browser",
  generate: getBrowserKokoroNarration,
};
