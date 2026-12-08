import { env, KokoroTTS } from "kokoro-js";

type Backend = "auto" | "webgpu" | "wasm";
type Precision = "fp32" | "fp16" | "q8" | "q4" | "q4f16";
type WorkerRequest =
  | { type: "generate"; id: number; text: string; voice: string; speed?: number; priority: number; backend?: Backend; precision?: Precision }
  | { type: "load"; id: number; backend?: Backend; precision?: Precision }
  | { type: "cancel"; id: number };
type WorkerReply =
  | { type: "loading"; progress?: { status?: string; file?: string; progress?: number; message?: string } }
  | { type: "ready"; device: "webgpu" | "wasm"; precision: Precision; modelLoadMs: number; downloadMs: number; initializationMs: number; modelReused: boolean }
  | { type: "loaded"; id: number; device: "webgpu" | "wasm"; precision: Precision }
  | { type: "started"; id: number; queueDepth: number; queueWaitMs: number; device: "webgpu" | "wasm"; precision: Precision }
  | { type: "queue"; queueDepth: number }
  | { type: "audio"; id: number; audio: Blob; durationSeconds: number; generationMs: number; audioPackMs: number; device: "webgpu" | "wasm"; precision: Precision; queueWaitMs: number }
  | { type: "error"; id?: number; message: string; fatal?: boolean; fallbackReason?: string };
const workerScope = self as unknown as {
  postMessage(message: WorkerReply): void;
  addEventListener(type: string, listener: (event: MessageEvent<WorkerRequest>) => void): void;
  navigator: Navigator & { gpu?: { requestAdapter: () => Promise<unknown | null> } };
};
const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";
const INFERENCE_TIMEOUT_MS = 45_000;
// The measured cold Chrome download was ~118s on this network. Give the
// download a bounded 180s window, then a separate 60s initialization window.
const MODEL_DOWNLOAD_TIMEOUT_MS = 180_000;
const MODEL_INITIALIZATION_TIMEOUT_MS = 60_000;
env.wasmPaths = { wasm: new URL("ort-wasm-simd-threaded.jsep.wasm", import.meta.url).href };
let model: KokoroTTS | null = null;
let device: "webgpu" | "wasm" = "wasm";
let precision: Precision = "q8";
let loadPromise: Promise<KokoroTTS> | null = null;
let loadStats = { modelLoadMs: 0, downloadMs: 0, initializationMs: 0, modelReused: false };
const cancelled = new Set<number>();
type QueuedWork = (Extract<WorkerRequest, { type: "generate" }> | Extract<WorkerRequest, { type: "load" }>) & { queuedAt: number };
const queue: QueuedWork[] = [];
let processing = false;
let activeId: number | null = null;
let cancellationCount = 0;

function reply(message: WorkerReply) { workerScope.postMessage(message); }

async function selectConfig(request: Extract<WorkerRequest, { type: "generate" }>) {
  if (request.backend === "wasm") return { device: "wasm" as const, precision: request.precision ?? "q8" };
  if (request.backend === "webgpu") {
    if (!workerScope.navigator.gpu || !await workerScope.navigator.gpu.requestAdapter()) throw new Error("WebGPU was requested, but Chrome could not provide a GPU adapter.");
    return { device: "webgpu" as const, precision: request.precision ?? "fp32" };
  }
  let fallbackReason = "Browser Kokoro requires working WebGPU for realtime narration; this browser does not expose a usable adapter.";
  if (workerScope.navigator.gpu) {
    try {
      if (await workerScope.navigator.gpu.requestAdapter()) return { device: "webgpu" as const, precision: request.precision ?? "fp32" };
      fallbackReason = "Chrome exposed WebGPU but could not provide an adapter.";
    } catch (error) {
      fallbackReason = "WebGPU adapter initialization failed: " + (error instanceof Error ? error.message : String(error));
    }
  }
  reply({ type: "loading", progress: { status: "backend-fallback", message: fallbackReason } });
  throw new Error(fallbackReason);
}

async function loadOn(deviceChoice: "webgpu" | "wasm", precisionChoice: Precision, requestId: number) {
  const started = performance.now();
  let downloadStarted: number | null = null;
  let downloadEnded = 0;
  let loadTimer: ReturnType<typeof setTimeout> | undefined;
  let rejectLoad: ((error: Error) => void) | undefined;
  const armLoadTimeout = (phase: "download" | "initialization") => {
    if (loadTimer) clearTimeout(loadTimer);
    const timeoutMs = phase === "download" ? MODEL_DOWNLOAD_TIMEOUT_MS : MODEL_INITIALIZATION_TIMEOUT_MS;
    loadTimer = setTimeout(() => {
      const reason = `Kokoro model ${phase} exceeded ${timeoutMs / 1000} seconds.`;
      reply({ type: "error", id: requestId, message: reason, fatal: true, fallbackReason: reason });
      rejectLoad?.(new Error(reason));
    }, timeoutMs);
  };
  // A cache hit can skip transfer callbacks entirely, so its default phase is
  // initialization. Any reported file transfer switches to the download bound.
  armLoadTimeout("initialization");
  const load = KokoroTTS.from_pretrained(MODEL_ID, {
    device: deviceChoice,
    dtype: precisionChoice,
    progress_callback: progress => {
      const state = progress as { status?: string; file?: string; progress?: number };
      if (state.status === "progress") {
        downloadStarted ??= performance.now();
        downloadEnded = performance.now();
        armLoadTimeout("download");
      } else if (state.status === "done") {
        if (downloadStarted !== null) downloadEnded = performance.now();
        armLoadTimeout("initialization");
      }
      reply({ type: "loading", progress: state });
    },
  });
  let loaded: KokoroTTS;
  try {
    loaded = await Promise.race([load, new Promise<never>((_, reject) => { rejectLoad = reject; })]);
  } finally { if (loadTimer) clearTimeout(loadTimer); }
  const modelLoadMs = performance.now() - started;
  const downloadMs = downloadStarted === null ? 0 : Math.max(0, downloadEnded - downloadStarted);
  model = loaded;
  device = deviceChoice;
  precision = precisionChoice;
  loadStats = { modelLoadMs, downloadMs, initializationMs: Math.max(0, modelLoadMs - downloadMs), modelReused: false };
  return loaded;
}

async function initialize(request: Extract<WorkerRequest, { type: "generate" }>) {
  const config = await selectConfig(request);
  if (model && device === config.device && precision === config.precision) {
    loadStats = { ...loadStats, modelReused: true };
    reply({ type: "ready", device, precision, ...loadStats });
    return model;
  }
  if (loadPromise) await loadPromise;
  if (model && device === config.device && precision === config.precision) return model;
  model = null;
  const requestedDevice = config.device;
  const requestedPrecision = config.precision;
  loadPromise = loadOn(requestedDevice, requestedPrecision, request.id).catch(async error => {
    if (request.backend === "auto" && requestedDevice === "webgpu") {
      const fallbackReason = error instanceof Error ? error.message : String(error);
      throw new Error("WebGPU model initialization failed: " + fallbackReason);
    }
    throw error;
  }).finally(() => { loadPromise = null; });
  const loaded = await loadPromise;
  reply({ type: "ready", device, precision, ...loadStats });
  return loaded;
}

async function generate(message: Extract<WorkerRequest, { type: "generate" }> & { queuedAt: number; startedAt: number }) {
  try {
    const activeModel = await initialize(message);
    if (cancelled.has(message.id)) return;
    const queueWaitMs = Math.max(0, message.startedAt - message.queuedAt);
    const inferenceStarted = performance.now();
    reply({ type: "started", id: message.id, queueDepth: queue.length, queueWaitMs, device, precision });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        const reason = "Kokoro inference exceeded " + INFERENCE_TIMEOUT_MS / 1000 + " seconds on " + device + " " + precision + ".";
        reply({ type: "error", id: message.id, message: reason, fatal: true, fallbackReason: reason });
        reject(new Error(reason));
      }, INFERENCE_TIMEOUT_MS);
    });
    let audio;
    try { audio = await Promise.race([activeModel.generate(message.text, { voice: message.voice as keyof typeof activeModel.voices, speed: message.speed ?? 1 }), timeout]); }
    finally { if (timer) clearTimeout(timer); }
    if (cancelled.has(message.id)) return;
    const durationSeconds = audio.audio.length / audio.sampling_rate;
    const generationMs = performance.now() - inferenceStarted;
    const packStarted = performance.now();
    const blob = audio.toBlob();
    reply({ type: "audio", id: message.id, audio: blob, durationSeconds, generationMs, audioPackMs: performance.now() - packStarted, device, precision, queueWaitMs });
  } catch (error) {
    if (cancelled.has(message.id)) return;
    // Fatal timeout has already been reported; parent replaces this worker so
    // a stuck underlying ONNX invocation cannot block the newly prioritized job.
    if (error instanceof Error && error.message.startsWith("Kokoro inference exceeded")) return;
    reply({ type: "error", id: message.id, message: error instanceof Error ? error.message : "Kokoro could not generate this sentence." });
  } finally {
    cancelled.delete(message.id);
    activeId = null;
  }
}

async function drainQueue() {
  if (processing) return;
  processing = true;
  while (queue.length) {
    queue.sort((left, right) => (left.type === "load" ? 0 : left.priority) - (right.type === "load" ? 0 : right.priority) || left.queuedAt - right.queuedAt);
    const next = queue.shift()!;
    activeId = next.id;
    reply({ type: "queue", queueDepth: queue.length });
    if (next.type === "load") {
      try {
        await initialize({ type: "generate", id: next.id, text: "", voice: "af_bella", priority: 0, backend: next.backend, precision: next.precision });
        reply({ type: "loaded", id: next.id, device, precision });
      } catch (error) {
        reply({ type: "error", id: next.id, message: error instanceof Error ? error.message : "Kokoro model could not load." });
      }
      activeId = null;
    } else if (!cancelled.has(next.id)) await generate({ ...next, startedAt: performance.now() });
    else { cancelled.delete(next.id); activeId = null; }
  }
  processing = false;
}

workerScope.addEventListener("message", (event: MessageEvent<WorkerRequest>) => {
  const message = event.data;
  if (message.type === "cancel") {
    cancellationCount += 1;
    cancelled.add(message.id);
    const queuedIndex = queue.findIndex(item => item.id === message.id);
    if (queuedIndex >= 0) { queue.splice(queuedIndex, 1); cancelled.delete(message.id); }
    // An active ONNX run cannot be interrupted; discard its result and service
    // the higher-priority target next. The counter is exposed in diagnostics.
    void cancellationCount;
    void activeId;
    reply({ type: "queue", queueDepth: queue.length });
    return;
  }
  queue.push({ ...message, queuedAt: performance.now() });
  reply({ type: "queue", queueDepth: queue.length });
  void drainQueue();
});
