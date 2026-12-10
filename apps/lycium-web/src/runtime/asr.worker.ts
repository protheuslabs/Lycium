// @ts-expect-error Resolved by next.config.mjs webpack alias via kokoro-js
import { env, pipeline } from "@huggingface/transformers";

type AsrRequest =
  | { type: "load"; id: number; modelId: string; backend: "auto" | "webgpu" | "wasm" }
  | { type: "transcribe"; id: number; modelId: string; backend: "auto" | "webgpu" | "wasm"; samples: Float32Array; startSec: number }
  | { type: "cancel"; id: number };

type AsrReply =
  | { type: "loading"; progress?: number; file?: string }
  | { type: "ready"; modelId: string; device: "webgpu" | "wasm"; modelLoadMs: number }
  | { type: "transcript"; id: number; text: string; chunks: Array<{ startSec: number; endSec: number; text: string }>; generationMs: number }
  | { type: "error"; id?: number; message: string };

const workerScope = self as unknown as {
  postMessage(msg: AsrReply): void;
  addEventListener(type: string, listener: (e: MessageEvent<AsrRequest>) => void): void;
  navigator: Navigator & { gpu?: { requestAdapter: () => Promise<unknown | null> } };
};

if (env.backends?.onnx?.wasm) {
  env.backends.onnx.wasm.wasmPaths = new URL("ort-wasm-simd-threaded.jsep.wasm", import.meta.url).href.replace(/[^/]+$/, "");
}

type AsrPipeline = (audio: Float32Array, options?: Record<string, unknown>) => Promise<{
  text?: string;
  chunks?: Array<{ timestamp?: [number | null, number | null]; text?: string }>;
}>;

let activeModelId = "";
let activeDevice: "webgpu" | "wasm" = "wasm";
let asrPipe: AsrPipeline | null = null;
const cancelled = new Set<number>();

async function ensurePipeline(modelId: string, backend: "auto" | "webgpu" | "wasm") {
  let device: "webgpu" | "wasm" = "wasm";
  if (backend === "webgpu" || backend === "auto") {
    try {
      if (workerScope.navigator.gpu && (await workerScope.navigator.gpu.requestAdapter())) device = "webgpu";
    } catch { /* Fall back to WASM */ }
  }
  if (asrPipe && activeModelId === modelId && activeDevice === device) return;
  const t0 = performance.now();
  const created = await (pipeline as unknown as (task: string, model: string, opts: Record<string, unknown>) => Promise<AsrPipeline>)(
    "automatic-speech-recognition",
    modelId,
    {
      device,
      dtype: device === "webgpu" ? "fp32" : "q8",
      progress_callback: (p: { progress?: number; file?: string }) => {
        workerScope.postMessage({ type: "loading", progress: p.progress, file: p.file });
      },
    },
  );
  asrPipe = created;
  activeModelId = modelId;
  activeDevice = device;
  workerScope.postMessage({ type: "ready", modelId, device, modelLoadMs: Math.round(performance.now() - t0) });
}

workerScope.addEventListener("message", async event => {
  const req = event.data;
  if (req.type === "cancel") { cancelled.add(req.id); return; }
  try {
    await ensurePipeline(req.modelId, req.backend);
    if (req.type === "load") return;
    if (cancelled.has(req.id)) { cancelled.delete(req.id); return; }

    const t0 = performance.now();
    const out = await asrPipe!(req.samples, { return_timestamps: true, chunk_length_s: 30, stride_length_s: 5 });
    if (cancelled.has(req.id)) { cancelled.delete(req.id); return; }
    const chunks = (out.chunks ?? []).map(c => ({
      startSec: req.startSec + (c.timestamp?.[0] ?? 0),
      endSec: req.startSec + (c.timestamp?.[1] ?? (c.timestamp?.[0] ?? 0) + 2),
      text: (c.text ?? "").trim(),
    })).filter(c => c.text.length > 0);
    workerScope.postMessage({
      type: "transcript",
      id: req.id,
      text: (out.text ?? "").trim(),
      chunks,
      generationMs: Math.round(performance.now() - t0),
    });
  } catch (err) {
    workerScope.postMessage({ type: "error", id: req.id, message: err instanceof Error ? err.message : String(err) });
  }
});
