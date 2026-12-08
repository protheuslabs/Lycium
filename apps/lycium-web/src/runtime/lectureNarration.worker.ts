import { env, KokoroTTS } from "kokoro-js";

type WorkerRequest =
  | { type: "generate"; id: number; text: string; voice: string; priority: number }
  | { type: "cancel"; id: number };

type WorkerReply =
  | { type: "loading"; progress?: { status?: string; file?: string; progress?: number } }
  | { type: "ready"; device: "webgpu" | "wasm"; modelLoadMs: number }
  | { type: "audio"; id: number; audio: Blob; durationSeconds: number; generationMs: number; device: "webgpu" | "wasm" }
  | { type: "error"; id?: number; message: string };

const workerScope = self as unknown as {
  postMessage(message: WorkerReply): void;
  addEventListener(type: string, listener: (event: MessageEvent<WorkerRequest>) => void): void;
};
const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";
// Transformers.js otherwise attempts a dynamic import of a CDN hosted ONNX
// loader. Keep both runtime artifacts local and matched to kokoro-js's pin.
env.wasmPaths = {
  wasm: new URL("ort-wasm-simd-threaded.jsep.wasm", import.meta.url).href,
};
let model: KokoroTTS | null = null;
let device: "webgpu" | "wasm" = "wasm";
let loadPromise: Promise<KokoroTTS> | null = null;
const cancelled = new Set<number>();

function reply(message: WorkerReply) {
  workerScope.postMessage(message);
}

async function initialize(forceWasm = false): Promise<KokoroTTS> {
  if (model && (!forceWasm || device === "wasm")) return model;
  if (loadPromise && !forceWasm) return loadPromise;
  const started = performance.now();
  // Start with the 92 MB quantized WASM model for predictable output and broad
  // browser coverage. WebGPU fp32 is an opt-in benchmark path, not a default.
  device = "wasm";
  loadPromise = KokoroTTS.from_pretrained(MODEL_ID, {
    device,
    dtype: "q8",
    progress_callback: progress => reply({ type: "loading", progress }),
  }).then(loaded => {
    model = loaded;
    reply({ type: "ready", device, modelLoadMs: performance.now() - started });
    return loaded;
  }).catch(async error => {
    loadPromise = null;
    if (device === "webgpu" && !forceWasm) return initialize(true);
    throw error;
  });
  return loadPromise;
}

const queue: Extract<WorkerRequest, { type: "generate" }>[] = [];
let processing = false;

async function generate(message: Extract<WorkerRequest, { type: "generate" }>) {
  try {
    let activeModel = await initialize();
    if (cancelled.has(message.id)) return;
    const inferenceStarted = performance.now();
    let audio;
    try {
      audio = await activeModel.generate(message.text, { voice: message.voice as "af_bella", speed: 1 });
    } catch (error) {
      if (device !== "webgpu") throw error;
      model = null;
      loadPromise = null;
      activeModel = await initialize(true);
      if (cancelled.has(message.id)) return;
      audio = await activeModel.generate(message.text, { voice: message.voice as "af_bella", speed: 1 });
    }
    if (cancelled.has(message.id)) return;
    const durationSeconds = audio.audio.length / audio.sampling_rate;
    reply({
      type: "audio",
      id: message.id,
      audio: audio.toBlob(),
      durationSeconds,
      // Exclude model download/initialization from the throughput measurement.
      generationMs: performance.now() - inferenceStarted,
      device,
    });
  } catch (error) {
    reply({ type: "error", id: message.id, message: error instanceof Error ? error.message : "Kokoro could not generate this sentence." });
  } finally {
    cancelled.delete(message.id);
  }
}

async function drainQueue() {
  if (processing) return;
  processing = true;
  while (queue.length) {
    queue.sort((left, right) => left.priority - right.priority || left.id - right.id);
    const next = queue.shift()!;
    if (!cancelled.has(next.id)) await generate(next);
    else cancelled.delete(next.id);
  }
  processing = false;
}

workerScope.addEventListener("message", (event: MessageEvent<WorkerRequest>) => {
  const message = event.data;
  if (message.type === "cancel") {
    cancelled.add(message.id);
    return;
  }
  queue.push(message);
  void drainQueue();
});
