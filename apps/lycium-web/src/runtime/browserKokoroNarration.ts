export type KokoroProgress = {
  phase: "loading-model" | "initializing-model" | "queued" | "generating" | "ready";
  progress?: number;
  file?: string;
  device?: "webgpu" | "wasm";
  precision?: string;
  modelLoadMs?: number;
  downloadMs?: number;
  initializationMs?: number;
  modelReused?: boolean;
  queueDepth?: number;
  queueWaitMs?: number;
};

export type NarrationDiagnostics = {
  backend: "webgpu" | "wasm" | "unknown";
  precision: string;
  modelLoadMs: number | null;
  downloadMs: number | null;
  initializationMs: number | null;
  lastGenerationMs: number | null;
  lastQueueWaitMs: number | null;
  lastAudioPackMs: number | null;
  lastAudioDurationSeconds: number | null;
  lastRealTimeFactor: number | null;
  queueDepth: number;
  bufferedAudioSeconds: number;
  cacheHits: number;
  cancellations: number;
  timeouts: number;
  generatedSegments: number;
  totalGenerationMs: number;
  totalAudioSeconds: number;
  backendChanges: number;
  sentenceBoundaryWaitCount: number;
  sentenceBoundaryWaitMs: number;
  sentenceBoundaryWaitMaxMs: number;
  slideBoundaryWaitCount: number;
  slideBoundaryWaitMs: number;
  slideBoundaryWaitMaxMs: number;
  prefetchedSegmentsUsed: number;
  crossSlidePrefetchUsed: number;
  seekAbortedSegments: number;
  fallbackReason: string | null;
};

const diagnostics: NarrationDiagnostics = {
  backend: "unknown", precision: "unknown", modelLoadMs: null, downloadMs: null,
  initializationMs: null, lastGenerationMs: null, lastQueueWaitMs: null, lastAudioPackMs: null, lastAudioDurationSeconds: null,
  lastRealTimeFactor: null, queueDepth: 0, bufferedAudioSeconds: 0,
  cacheHits: 0, cancellations: 0, timeouts: 0,
  generatedSegments: 0, totalGenerationMs: 0, totalAudioSeconds: 0, backendChanges: 0,
  sentenceBoundaryWaitCount: 0, sentenceBoundaryWaitMs: 0, sentenceBoundaryWaitMaxMs: 0,
  slideBoundaryWaitCount: 0, slideBoundaryWaitMs: 0, slideBoundaryWaitMaxMs: 0,
  prefetchedSegmentsUsed: 0, crossSlidePrefetchUsed: 0, seekAbortedSegments: 0,
  fallbackReason: null,
};
const diagnosticListeners = new Set<(value: NarrationDiagnostics) => void>();
export function getNarrationDiagnostics() { return { ...diagnostics }; }
export function subscribeNarrationDiagnostics(listener: (value: NarrationDiagnostics) => void) {
  diagnosticListeners.add(listener);
  listener(getNarrationDiagnostics());
  return () => { diagnosticListeners.delete(listener); };
}
export function updateNarrationBufferDiagnostics(seconds: number) {
  diagnostics.bufferedAudioSeconds = Math.max(0, seconds);
  publishDiagnostics();
}
export function recordNarrationBoundaryWait(milliseconds: number, slideBoundary: boolean) {
  if (!Number.isFinite(milliseconds) || milliseconds < 0) return;
  if (slideBoundary) {
    diagnostics.slideBoundaryWaitCount += 1;
    diagnostics.slideBoundaryWaitMs += milliseconds;
    diagnostics.slideBoundaryWaitMaxMs = Math.max(diagnostics.slideBoundaryWaitMaxMs, milliseconds);
  } else {
    diagnostics.sentenceBoundaryWaitCount += 1;
    diagnostics.sentenceBoundaryWaitMs += milliseconds;
    diagnostics.sentenceBoundaryWaitMaxMs = Math.max(diagnostics.sentenceBoundaryWaitMaxMs, milliseconds);
  }
  publishDiagnostics();
}
export function recordNarrationPrefetchUsed(crossSlide: boolean) {
  diagnostics.prefetchedSegmentsUsed += 1;
  if (crossSlide) diagnostics.crossSlidePrefetchUsed += 1;
  publishDiagnostics();
}
export function recordNarrationSeekAborts(count: number) {
  diagnostics.seekAbortedSegments += Math.max(0, count);
  publishDiagnostics();
}
function publishDiagnostics() {
  const value = getNarrationDiagnostics();
  for (const listener of diagnosticListeners) listener(value);
}

export type NarratedSegment = {
  audio: Blob;
  durationSeconds: number;
  generationMs: number;
  queueWaitMs: number;
  audioPackMs: number;
  device: "webgpu" | "wasm";
  precision: string;
  cached: boolean;
};

type Backend = "auto" | "webgpu" | "wasm";
type Precision = "fp32" | "fp16" | "q8" | "q4" | "q4f16";
export type KokoroGenerationOptions = { signal?: AbortSignal; priority?: number; backend?: Backend; precision?: Precision; voice?: string; speed?: number; useCache?: boolean; onProgress?: (progress: KokoroProgress) => void };
export const KOKORO_VOICE_IDS = ["af_heart", "af_alloy", "af_aoede", "af_bella", "af_jessica", "af_kore", "af_nicole", "af_nova", "af_river", "af_sarah", "af_sky", "am_adam", "am_echo", "am_eric", "am_fenrir", "am_liam", "am_michael", "am_onyx", "am_puck", "am_santa", "bf_alice", "bf_emma", "bf_isabella", "bf_lily", "bm_daniel", "bm_fable", "bm_george", "bm_lewis"] as const;
type WorkerResponse =
  | { type: "loading"; progress?: { status?: string; file?: string; progress?: number; message?: string } }
  | { type: "ready"; device: "webgpu" | "wasm"; precision: Precision; modelLoadMs: number; downloadMs: number; initializationMs: number; modelReused: boolean }
  | { type: "loaded"; id: number; device: "webgpu" | "wasm"; precision: Precision }
  | { type: "started"; id: number; queueDepth: number; queueWaitMs: number; device: "webgpu" | "wasm"; precision: Precision }
  | { type: "queue"; queueDepth: number }
  | { type: "audio"; id: number; audio: Blob; durationSeconds: number; generationMs: number; audioPackMs: number; device: "webgpu" | "wasm"; precision: Precision; queueWaitMs: number }
  | { type: "error"; id?: number; message: string; fatal?: boolean; fallbackReason?: string };

type PendingRequest = {
  resolve: (segment: NarratedSegment) => void;
  reject: (error: Error) => void;
  signal?: AbortSignal;
  onAbort: () => void;
  onProgress?: (progress: KokoroProgress) => void;
  text: string;
  voice: string;
  speed: number;
  priority: number;
  backend: Backend;
  precision: Precision;
};

type InFlightGeneration = {
  promise: Promise<NarratedSegment>;
  controller: AbortController;
  consumers: number;
  settled: boolean;
  progressSubscribers: Set<(progress: KokoroProgress) => void>;
};

const CACHE_NAME = "lycium-speech-kokoro-v1";
const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";
export const KOKORO_LECTURE_DEFAULT_VOICE = "af_bella";
const MAX_CACHED_SEGMENTS = 180;
const MAX_CACHED_AUDIO_BYTES = 64 * 1024 * 1024;
let worker: Worker | null = null;
let activeRequestId: number | null = null;
let nextId = 0;
const pending = new Map<number, PendingRequest>();
const pendingLoads = new Map<number, { resolve: () => void; reject: (error: Error) => void; onProgress?: (progress: KokoroProgress) => void; signal?: AbortSignal; onAbort: () => void }>();
const inFlight = new Map<string, InFlightGeneration>();

async function cacheKey(text: string, voice: string, speed: number, backend: Backend, precision: Precision) {
  if (!globalThis.crypto?.subtle || typeof location === "undefined") return null;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${MODEL_ID}\0${voice}\0${speed}\0${backend}\0${precision}\0${text}`));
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
      if (message.progress?.status === "backend-fallback" && message.progress.message) {
        diagnostics.fallbackReason = message.progress.message;
        publishDiagnostics();
      }
      publishDiagnostics();
      for (const load of pendingLoads.values()) load.onProgress?.({ phase: "loading-model", progress: message.progress?.progress, file: message.progress?.file });
      for (const request of pending.values()) request.onProgress?.({
        phase: "loading-model",
        progress: message.progress?.progress,
        file: message.progress?.file,
      });
      return;
    }
    if (message.type === "queue") {
      diagnostics.queueDepth = message.queueDepth;
      publishDiagnostics();
      for (const request of pending.values()) request.onProgress?.({ phase: "queued", queueDepth: message.queueDepth });
      return;
    }
    if (message.type === "ready") {
      diagnostics.backend = message.device;
      diagnostics.precision = message.precision;
      diagnostics.modelLoadMs = message.modelLoadMs;
      diagnostics.downloadMs = message.downloadMs;
      diagnostics.initializationMs = message.initializationMs;
      publishDiagnostics();
      for (const load of pendingLoads.values()) load.onProgress?.({
        phase: message.modelReused ? "ready" : "initializing-model",
        device: message.device,
        precision: message.precision,
        modelLoadMs: message.modelLoadMs,
        downloadMs: message.downloadMs,
        initializationMs: message.initializationMs,
        modelReused: message.modelReused,
      });
      for (const request of pending.values()) request.onProgress?.({
        phase: message.modelReused ? "ready" : "initializing-model",
        device: message.device, precision: message.precision,
        modelLoadMs: message.modelLoadMs, downloadMs: message.downloadMs, initializationMs: message.initializationMs,
        modelReused: message.modelReused,
      });
      return;
    }
    if (message.type === "loaded") {
      const load = pendingLoads.get(message.id);
      if (!load) return;
      pendingLoads.delete(message.id);
      load.signal?.removeEventListener("abort", load.onAbort);
      diagnostics.backend = message.device;
      diagnostics.precision = message.precision;
      publishDiagnostics();
      load.onProgress?.({ phase: "ready", device: message.device, precision: message.precision });
      load.resolve();
      return;
    }
    if (message.type === "started") {
      activeRequestId = message.id;
      const request = pending.get(message.id);
      diagnostics.queueDepth = message.queueDepth;
      if (request) request.onProgress?.({ phase: "generating", device: message.device, precision: message.precision, queueDepth: message.queueDepth, queueWaitMs: message.queueWaitMs });
      publishDiagnostics();
      return;
    }
    if (message.type === "audio") {
      if (activeRequestId === message.id) activeRequestId = null;
      const request = pending.get(message.id);
      if (!request) return;
      pending.delete(message.id);
      request.signal?.removeEventListener("abort", request.onAbort);
      if (diagnostics.backend !== "unknown" && diagnostics.backend !== message.device) diagnostics.backendChanges += 1;
      diagnostics.backend = message.device;
      diagnostics.precision = message.precision;
      diagnostics.generatedSegments += 1;
      diagnostics.totalGenerationMs += message.generationMs;
      diagnostics.totalAudioSeconds += message.durationSeconds;
      diagnostics.lastGenerationMs = message.generationMs;
      diagnostics.lastQueueWaitMs = message.queueWaitMs;
      diagnostics.lastAudioPackMs = message.audioPackMs;
      diagnostics.lastAudioDurationSeconds = message.durationSeconds;
      diagnostics.lastRealTimeFactor = message.generationMs / (message.durationSeconds * 1000);
      diagnostics.queueDepth = Math.max(0, diagnostics.queueDepth - 1);
      publishDiagnostics();
      request.onProgress?.({ phase: "ready", device: message.device, precision: message.precision });
      request.resolve({
        audio: message.audio,
        durationSeconds: message.durationSeconds,
        generationMs: message.generationMs,
        queueWaitMs: message.queueWaitMs,
        audioPackMs: message.audioPackMs,
        device: message.device,
        precision: message.precision,
        cached: false,
      });
      return;
    }
    if (message.type === "error" && message.fatal && message.id !== undefined) {
      diagnostics.timeouts += 1;
      diagnostics.fallbackReason = message.fallbackReason ?? message.message;
      publishDiagnostics();
      const failed = pending.get(message.id);
      const failedLoad = pendingLoads.get(message.id);
      if (failedLoad) {
        pendingLoads.delete(message.id);
        failedLoad.signal?.removeEventListener("abort", failedLoad.onAbort);
        failedLoad.reject(new Error(message.message));
      }
      for (const [loadId, load] of pendingLoads) {
        pendingLoads.delete(loadId);
        load.signal?.removeEventListener("abort", load.onAbort);
        load.reject(new Error("Kokoro worker restarted after another model load failed: " + message.message));
      }
      if (activeRequestId === message.id) activeRequestId = null;
      if (failed) {
        pending.delete(message.id);
        failed.signal?.removeEventListener("abort", failed.onAbort);
        failed.reject(new Error(message.message));
      }
      const previousWorker = worker;
      worker = null;
      previousWorker?.terminate();
      if (pending.size) {
        const replacement = getWorker();
        for (const [id, request] of [...pending].sort((a, b) => a[1].priority - b[1].priority)) replacement.postMessage({ type: "generate", id, text: request.text, voice: request.voice, speed: request.speed, priority: request.priority, backend: request.backend, precision: request.precision });
      }
      return;
    }
    const request = message.id === undefined ? undefined : pending.get(message.id);
    const load = message.id === undefined ? undefined : pendingLoads.get(message.id);
    if (!request && !load) return;
    if (activeRequestId === message.id) activeRequestId = null;
    pending.delete(message.id!);
    request?.signal?.removeEventListener("abort", request.onAbort);
    load?.signal?.removeEventListener("abort", load.onAbort);
    diagnostics.fallbackReason = message.fallbackReason ?? message.message;
    publishDiagnostics();
    request?.reject(new Error(message.message));
    load?.reject(new Error(message.message));
  });
  worker.addEventListener("error", event => {
    for (const request of pending.values()) {
      request.reject(new Error(event.message || "The local narration worker stopped."));
    }
    pending.clear();
    for (const load of pendingLoads.values()) {
      load.signal?.removeEventListener("abort", load.onAbort);
      load.reject(new Error(event.message || "The local narration worker stopped."));
    }
    pendingLoads.clear();
    worker?.terminate();
    worker = null;
  });
  return worker;
}

function generateInWorker(text: string, signal?: AbortSignal, onProgress?: (progress: KokoroProgress) => void, priority = 0, backend: Backend = "auto", precision: Precision = "fp32", voice = KOKORO_LECTURE_DEFAULT_VOICE, speed = 1) {
  const id = ++nextId;
  const activeWorker = getWorker();
  return new Promise<NarratedSegment>((resolve, reject) => {
    const onAbort = () => {
      const request = pending.get(id);
      if (!request) return;
      activeWorker.postMessage({ type: "cancel", id });
      pending.delete(id);
      diagnostics.cancellations += 1;
      publishDiagnostics();
      reject(new DOMException("Narration request was cancelled.", "AbortError"));
      // An active ONNX call cannot be interrupted. Replace its worker on an
      // explicit seek so obsolete work cannot delay the required next segment.
      if (activeRequestId === id && worker === activeWorker) {
        activeRequestId = null;
        worker = null;
        activeWorker.terminate();
        const replacement = getWorker();
        for (const [pendingId, queued] of [...pending].sort((a, b) => a[1].priority - b[1].priority)) {
          replacement.postMessage({ type: "generate", id: pendingId, text: queued.text, voice: queued.voice, speed: queued.speed, priority: queued.priority, backend: queued.backend, precision: queued.precision });
        }
      }
    };
    if (signal?.aborted) {
      onAbort();
      return;
    }
    pending.set(id, { resolve, reject, signal, onAbort, onProgress, text, voice, speed, priority, backend, precision });
    signal?.addEventListener("abort", onAbort, { once: true });
    activeWorker.postMessage({ type: "generate", id, text, voice, speed, priority, backend, precision });
  });
}

export function loadBrowserKokoroModel(options: { backend?: Backend; precision?: Precision; signal?: AbortSignal; onProgress?: (progress: KokoroProgress) => void } = {}) {
  if (options.signal?.aborted) return Promise.reject(new DOMException("Model loading was cancelled.", "AbortError"));
  const id = ++nextId;
  const activeWorker = getWorker();
  return new Promise<void>((resolve, reject) => {
    const onAbort = () => {
      if (!pendingLoads.has(id)) return;
      pendingLoads.delete(id);
      activeWorker.postMessage({ type: "cancel", id });
      diagnostics.cancellations += 1;
      publishDiagnostics();
      reject(new DOMException("Model loading was cancelled.", "AbortError"));
    };
    pendingLoads.set(id, { resolve, reject, onProgress: options.onProgress, signal: options.signal, onAbort });
    options.signal?.addEventListener("abort", onAbort, { once: true });
    activeWorker.postMessage({ type: "load", id, backend: options.backend ?? "auto", precision: options.precision ?? "fp32" });
  });
}

export function unloadBrowserKokoroModel() {
  for (const flight of inFlight.values()) flight.controller.abort();
  inFlight.clear();
  for (const request of pending.values()) {
    request.signal?.removeEventListener("abort", request.onAbort);
    request.reject(new DOMException("The Kokoro model was unloaded.", "AbortError"));
  }
  pending.clear();
  for (const load of pendingLoads.values()) {
    load.signal?.removeEventListener("abort", load.onAbort);
    load.reject(new DOMException("The Kokoro model was unloaded.", "AbortError"));
  }
  pendingLoads.clear();
  worker?.terminate();
  worker = null;
  activeRequestId = null;
  diagnostics.backend = "unknown";
  diagnostics.precision = "unknown";
  diagnostics.queueDepth = 0;
  publishDiagnostics();
}

/** Generates one sentence on-device. The worker stays warm; audio is cached locally. */
export async function getBrowserKokoroNarration(
  text: string,
  options: KokoroGenerationOptions = {},
): Promise<NarratedSegment> {
  const script = text.trim();
  if (!script) throw new Error("This lecture sentence is empty.");
  if (options.signal?.aborted) throw new DOMException("Narration request was cancelled.", "AbortError");
  const voice = options.voice ?? KOKORO_LECTURE_DEFAULT_VOICE;
  const speed = options.speed ?? 1;
  if (!KOKORO_VOICE_IDS.includes(voice as typeof KOKORO_VOICE_IDS[number])) throw new Error(`Unsupported Kokoro voice: ${voice}`);
  if (!Number.isFinite(speed) || speed < 0.5 || speed > 2) throw new Error("Kokoro speech speed must be between 0.5 and 2.");
  const key = await cacheKey(script, voice, speed, options.backend ?? "auto", options.precision ?? "fp32").catch(() => null);
  if (options.useCache !== false && key && "caches" in globalThis) {
    try {
      const cache = await caches.open(CACHE_NAME);
      const saved = await cache.match(key);
      if (saved) {
        const duration = Number(saved.headers.get("x-lycium-duration-seconds"));
        const generationMs = Number(saved.headers.get("x-lycium-generation-ms") ?? 0);
        const device = saved.headers.get("x-lycium-device") === "webgpu" ? "webgpu" : "wasm";
        const savedPrecision = saved.headers.get("x-lycium-precision") || "q8";
        if (Number.isFinite(duration) && duration > 0) {
          diagnostics.cacheHits += 1;
          publishDiagnostics();
          return {
            audio: await saved.blob(),
            durationSeconds: duration,
            generationMs: Number.isFinite(generationMs) && generationMs > 0 ? generationMs : 0,
            queueWaitMs: 0,
            audioPackMs: 0,
            device,
            precision: savedPrecision,
            cached: true,
          };
        }
        await cache.delete(key);
      }
    } catch {
      // Storage restrictions should disable the cache, not local inference.
    }
  }
  if (options.signal?.aborted) throw new DOMException("Narration request was cancelled.", "AbortError");

  const requestKey = `${key?.url ?? `${voice}\0${speed}\0${script}`}\0${options.backend ?? "auto"}\0${options.precision ?? "fp32"}`;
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
    }, options.priority, options.backend, options.precision, voice, speed).then(segment => {
      if (options.useCache !== false && key && "caches" in globalThis) {
        // Return usable audio immediately. Cache writes/eviction are best effort
        // and must not stall the player's segment boundary.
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
            // Browser storage is opportunistic; a quota/cache failure must not
            // discard audio that has already been generated successfully.
          }
        })();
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
  return { id: MODEL_ID, revision: "v1.0", estimatedModelBytes: 92_400_000 };
}
