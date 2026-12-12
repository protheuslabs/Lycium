export type AsrModelSpec = {
  id: string;
  name: string;
  estimatedDownloadBytes: number;
  license: string;
};

export const ASR_MODELS: readonly AsrModelSpec[] = [
  { id: "Xenova/whisper-tiny.en", name: "Whisper Tiny EN (Fast · ~75 MB)", estimatedDownloadBytes: 75_000_000, license: "MIT" },
  { id: "Xenova/whisper-base.en", name: "Whisper Base EN (Accurate · ~145 MB)", estimatedDownloadBytes: 145_000_000, license: "MIT" },
];

export type TranscriptChunk = { startSec: number; endSec: number; text: string };
export type AsrProgress = { phase: "loading" | "transcribing"; progress?: number; file?: string };

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, {
  resolve: (v: { text: string; chunks: TranscriptChunk[]; generationMs: number }) => void;
  reject: (e: Error) => void;
  onProgress?: (p: AsrProgress) => void;
}>();

function ensureAsrWorker(): Worker {
  if (worker) return worker;
  if (typeof Worker === "undefined") throw new Error("Web Workers are unavailable in this browser.");
  const instance = new Worker(new URL("./asr.worker.ts", import.meta.url), { type: "module" });
  instance.addEventListener("message", event => {
    const msg = event.data as
      | { type: "loading"; progress?: number; file?: string }
      | { type: "transcript"; id: number; text: string; chunks: TranscriptChunk[]; generationMs: number }
      | { type: "error"; id?: number; message: string };
    if (msg.type === "loading") {
      pending.forEach(w => w.onProgress?.({ phase: "loading", progress: msg.progress, file: msg.file }));
    } else if (msg.type === "transcript") {
      const entry = pending.get(msg.id);
      if (entry) {
        pending.delete(msg.id);
        entry.resolve({ text: msg.text, chunks: msg.chunks, generationMs: msg.generationMs });
      }
    } else if (msg.type === "error") {
      const err = new Error(msg.message);
      if (msg.id !== undefined && pending.has(msg.id)) {
        const entry = pending.get(msg.id)!;
        pending.delete(msg.id);
        entry.reject(err);
      } else {
        pending.forEach(entry => entry.reject(err));
        pending.clear();
      }
    }
  });
  worker = instance;
  return instance;
}

export function transcribeAudioChunk(
  samples: Float32Array,
  options: { modelId?: string; backend?: "auto" | "webgpu" | "wasm"; startSec?: number; signal?: AbortSignal; onProgress?: (p: AsrProgress) => void } = {},
) {
  if (options.signal?.aborted) return Promise.reject(new DOMException("Aborted", "AbortError"));
  const w = ensureAsrWorker();
  const id = nextId++;
  return new Promise<{ text: string; chunks: TranscriptChunk[]; generationMs: number }>((resolve, reject) => {
    pending.set(id, { resolve, reject, onProgress: options.onProgress });
    options.signal?.addEventListener("abort", () => {
      pending.delete(id);
      w.postMessage({ type: "cancel", id });
      reject(new DOMException("Aborted", "AbortError"));
    }, { once: true });
    w.postMessage({
      type: "transcribe",
      id,
      modelId: options.modelId ?? ASR_MODELS[0]!.id,
      backend: options.backend ?? "auto",
      samples,
      startSec: options.startSec ?? 0,
    });
  });
}

export function unloadAsrModel() {
  if (worker) { worker.terminate(); worker = null; }
  pending.clear();
}
