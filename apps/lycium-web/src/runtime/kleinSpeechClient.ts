import type { KokoroProgress, NarratedSegment } from "./browserKokoroNarration";

export const KLEIN_FLASH_MODEL_ID = "klein-ml/Klein-TTS-X1.5-Flash";
export const KLEIN_FLASH_REVISION = "main";
export const KLEIN_FLASH_DEFAULT_VOICE = "klein_default";

export type KleinBenchmarkMetrics = {
  modelLoadMs: number | null;
  firstAudioMs: number | null;
  lastGenerationMs: number | null;
  lastRealTimeFactor: number | null;
  totalAssetBytes: number | null;
  usedJsHeapBytes: number | null;
};

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, {
  resolve: (value: NarratedSegment) => void;
  reject: (reason: Error) => void;
  onProgress?: (p: KokoroProgress) => void;
}>();
const loadWaiters: Array<{ resolve: () => void; reject: (err: Error) => void; onProgress?: (p: KokoroProgress) => void }> = [];

let metrics: KleinBenchmarkMetrics = {
  modelLoadMs: null,
  firstAudioMs: null,
  lastGenerationMs: null,
  lastRealTimeFactor: null,
  totalAssetBytes: null,
  usedJsHeapBytes: null,
};

function readHeapBytes(): number | null {
  const perf = typeof performance !== "undefined" ? (performance as Performance & { memory?: { usedJSHeapSize: number } }) : null;
  return perf?.memory?.usedJSHeapSize ?? null;
}

function ensureWorker(): Worker {
  if (worker) return worker;
  if (typeof Worker === "undefined") throw new Error("Web Workers are unavailable in this environment.");
  const instance = new Worker(new URL("./kleinSpeech.worker.ts", import.meta.url), { type: "module" });
  instance.addEventListener("message", event => {
    const msg = event.data as
      | { type: "loading"; progress?: { file?: string; progress?: number } }
      | { type: "ready"; modelLoadMs: number; totalAssetBytes: number }
      | { type: "audio"; id: number; audio: Blob; durationSeconds: number; generationMs: number; firstAudioMs: number; totalAssetBytes: number }
      | { type: "error"; id?: number; message: string };

    if (msg.type === "loading") {
      const p: KokoroProgress = { phase: "loading-model", file: msg.progress?.file, progress: msg.progress?.progress };
      loadWaiters.forEach(w => w.onProgress?.(p));
      pending.forEach(w => w.onProgress?.(p));
    } else if (msg.type === "ready") {
      metrics = { ...metrics, modelLoadMs: msg.modelLoadMs, totalAssetBytes: msg.totalAssetBytes, usedJsHeapBytes: readHeapBytes() };
      while (loadWaiters.length) loadWaiters.shift()!.resolve();
    } else if (msg.type === "audio") {
      const rtf = msg.durationSeconds > 0 ? msg.generationMs / (msg.durationSeconds * 1000) : null;
      metrics = {
        ...metrics,
        firstAudioMs: msg.firstAudioMs,
        lastGenerationMs: msg.generationMs,
        lastRealTimeFactor: rtf,
        totalAssetBytes: msg.totalAssetBytes,
        usedJsHeapBytes: readHeapBytes(),
      };
      const entry = pending.get(msg.id);
      if (entry) {
        pending.delete(msg.id);
        entry.resolve({
          audio: msg.audio,
          durationSeconds: msg.durationSeconds,
          generationMs: msg.generationMs,
          queueWaitMs: 0,
          audioPackMs: 0,
          device: "wasm",
          precision: "fp32",
          cached: false,
        });
      }
    } else if (msg.type === "error") {
      const err = new Error(msg.message);
      if (msg.id !== undefined && pending.has(msg.id)) {
        const entry = pending.get(msg.id)!;
        pending.delete(msg.id);
        entry.reject(err);
      } else {
        while (loadWaiters.length) loadWaiters.shift()!.reject(err);
        pending.forEach(entry => entry.reject(err));
        pending.clear();
      }
    }
  });
  worker = instance;
  return instance;
}

export function getKleinBenchmarkMetrics(): KleinBenchmarkMetrics {
  return { ...metrics };
}

export function loadKleinFlashModel(options: { signal?: AbortSignal; onProgress?: (p: KokoroProgress) => void } = {}): Promise<void> {
  if (options.signal?.aborted) return Promise.reject(new DOMException("Aborted", "AbortError"));
  const w = ensureWorker();
  const id = nextId++;
  return new Promise<void>((resolve, reject) => {
    const waiter = { resolve, reject, onProgress: options.onProgress };
    loadWaiters.push(waiter);
    options.signal?.addEventListener("abort", () => {
      const idx = loadWaiters.indexOf(waiter);
      if (idx >= 0) loadWaiters.splice(idx, 1);
      reject(new DOMException("Aborted", "AbortError"));
    }, { once: true });
    w.postMessage({ type: "load", id });
  });
}

export function generateKleinFlashSpeech(
  text: string,
  options: { voiceId?: string; speed?: number; signal?: AbortSignal; onProgress?: (p: KokoroProgress) => void } = {},
): Promise<NarratedSegment> {
  if (options.signal?.aborted) return Promise.reject(new DOMException("Aborted", "AbortError"));
  const w = ensureWorker();
  const id = nextId++;
  return new Promise<NarratedSegment>((resolve, reject) => {
    pending.set(id, { resolve, reject, onProgress: options.onProgress });
    options.signal?.addEventListener("abort", () => {
      pending.delete(id);
      w.postMessage({ type: "cancel", id });
      reject(new DOMException("Aborted", "AbortError"));
    }, { once: true });
    w.postMessage({ type: "generate", id, text, voice: options.voiceId ?? KLEIN_FLASH_DEFAULT_VOICE, speed: options.speed });
  });
}

export function unloadKleinFlashModel() {
  if (worker) {
    worker.terminate();
    worker = null;
  }
  pending.clear();
  loadWaiters.length = 0;
}
