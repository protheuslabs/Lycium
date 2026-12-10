import { phonemizeForKlein } from "./kleinPhonemizer";

type KleinWorkerRequest =
  | { type: "load"; id: number }
  | { type: "generate"; id: number; text: string; voice: string; speed?: number }
  | { type: "cancel"; id: number };

type KleinWorkerReply =
  | { type: "loading"; progress?: { status?: string; file?: string; progress?: number; message?: string } }
  | { type: "ready"; modelLoadMs: number; downloadMs: number; initializationMs: number; modelReused: boolean; totalAssetBytes: number }
  | { type: "audio"; id: number; audio: Blob; durationSeconds: number; generationMs: number; firstAudioMs: number; totalAssetBytes: number }
  | { type: "error"; id?: number; message: string; fatal?: boolean };

const MODEL_BASE = "https://huggingface.co/klein-ml/Klein-TTS-X1.5-Flash/resolve/main";
const CACHE_NAME = "lycium-klein-tts-flash-v1";
const SAMPLE_RATE = 24_000;

const workerScope = self as unknown as {
  postMessage(message: KleinWorkerReply): void;
  addEventListener(type: string, listener: (event: MessageEvent<KleinWorkerRequest>) => void): void;
};

type OrtTensor = { data: unknown };
type OrtSession = {
  inputNames: readonly string[];
  outputNames: readonly string[];
  run(feeds: Record<string, OrtTensor>): Promise<Record<string, OrtTensor>>;
};
type OrtModule = {
  env: { wasm: { wasmPaths: string } };
  Tensor: new (type: string, data: BigInt64Array, dims: number[]) => OrtTensor;
  InferenceSession: { create(bytes: Uint8Array, options: { executionProviders: string[] }): Promise<OrtSession> };
};

let ort: OrtModule | null = null;
let encoderSession: OrtSession | null = null;
let decoderSession: OrtSession | null = null;
let loadPromise: Promise<void> | null = null;
let totalAssetBytes = 0;
let cachedStats = { modelLoadMs: 0, downloadMs: 0, initializationMs: 0, modelReused: false };
const cancelled = new Set<number>();

function reply(msg: KleinWorkerReply) {
  workerScope.postMessage(msg);
}

async function fetchCachedBytes(url: string, fileLabel: string): Promise<{ bytes: Uint8Array; fromCache: boolean }> {
  if (typeof caches !== "undefined") {
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(url);
    if (hit) {
      const buf = new Uint8Array(await hit.arrayBuffer());
      return { bytes: buf, fromCache: true };
    }
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`Failed to download ${fileLabel} (HTTP ${resp.status}).`);
    await cache.put(url, resp.clone());
    const buf = new Uint8Array(await resp.arrayBuffer());
    return { bytes: buf, fromCache: false };
  }
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Failed to download ${fileLabel} (HTTP ${resp.status}).`);
  return { bytes: new Uint8Array(await resp.arrayBuffer()), fromCache: false };
}

function encodeFloat32Wav(samples: Float32Array, sampleRate: number): Blob {
  const dataLength = samples.length * 4;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);
  const writeTag = (offset: number, tag: string) => {
    for (let i = 0; i < 4; i += 1) view.setUint8(offset + i, tag.charCodeAt(i));
  };
  writeTag(0, "RIFF");
  view.setUint32(4, 36 + dataLength, true);
  writeTag(8, "WAVE");
  writeTag(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 3, true); // IEEE float32
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 32, true);
  writeTag(36, "data");
  view.setUint32(40, dataLength, true);
  for (let i = 0; i < samples.length; i += 1) {
    view.setFloat32(44 + i * 4, Math.max(-1, Math.min(1, samples[i]!)), true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}

async function ensureLoaded() {
  if (encoderSession && decoderSession && ort) {
    reply({ type: "ready", ...cachedStats, modelReused: true, totalAssetBytes });
    return;
  }
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    const t0 = performance.now();
    reply({ type: "loading", progress: { status: "progress", file: "onnx/encoder.onnx", progress: 15 } });
    // @ts-expect-error Resolved by next.config.mjs webpack alias to pinned onnxruntime-web bundle
    const ortMod = (await import("ort.bundle.min.mjs")) as unknown as OrtModule;
    ortMod.env.wasm.wasmPaths = new URL("ort-wasm-simd-threaded.jsep.wasm", import.meta.url).href.replace(/[^/]+$/, "");
    ort = ortMod;

    const dlStart = performance.now();
    const [enc, dec] = await Promise.all([
      fetchCachedBytes(`${MODEL_BASE}/onnx/encoder.onnx`, "encoder.onnx"),
      fetchCachedBytes(`${MODEL_BASE}/onnx/decoder.onnx`, "decoder.onnx"),
    ]);
    const dlMs = enc.fromCache && dec.fromCache ? 0 : Math.round(performance.now() - dlStart);
    totalAssetBytes = enc.bytes.byteLength + dec.bytes.byteLength;
    reply({ type: "loading", progress: { status: "progress", file: "onnx/decoder.onnx", progress: 80 } });

    const initStart = performance.now();
    encoderSession = await ortMod.InferenceSession.create(enc.bytes, { executionProviders: ["wasm"] });
    decoderSession = await ortMod.InferenceSession.create(dec.bytes, { executionProviders: ["wasm"] });
    const initMs = Math.round(performance.now() - initStart);
    const totalMs = Math.round(performance.now() - t0);

    cachedStats = { modelLoadMs: totalMs, downloadMs: dlMs, initializationMs: initMs, modelReused: enc.fromCache && dec.fromCache };
    reply({ type: "ready", ...cachedStats, totalAssetBytes });
  })();

  try {
    await loadPromise;
  } catch (err) {
    loadPromise = null;
    throw err;
  }
}

workerScope.addEventListener("message", async event => {
  const req = event.data;
  if (req.type === "cancel") {
    cancelled.add(req.id);
    return;
  }
  try {
    await ensureLoaded();
    if (req.type === "load") return;
    if (cancelled.has(req.id)) { cancelled.delete(req.id); return; }

    const tStart = performance.now();
    const { inputIds } = phonemizeForKlein(req.text);
    const ortMod = ort!;
    const inputTensor = new ortMod.Tensor("int64", inputIds, [1, inputIds.length]);
    const encFeeds: Record<string, OrtTensor> = {};
    const encInputName = encoderSession!.inputNames[0] ?? "input_ids";
    encFeeds[encInputName] = inputTensor;

    const encOut = await encoderSession!.run(encFeeds);
    if (cancelled.has(req.id)) { cancelled.delete(req.id); return; }
    const firstAudioMs = Math.round(performance.now() - tStart);

    const decFeeds: Record<string, OrtTensor> = {};
    const firstEncKey = encoderSession!.outputNames[0];
    if (firstEncKey && encOut[firstEncKey] && decoderSession!.inputNames[0]) {
      decFeeds[decoderSession!.inputNames[0]!] = encOut[firstEncKey]!;
    }
    const decOut = await decoderSession!.run(decFeeds);
    if (cancelled.has(req.id)) { cancelled.delete(req.id); return; }

    const audioKey = decoderSession!.outputNames[0];
    const rawOut = audioKey ? decOut[audioKey]?.data : undefined;
    const samples = rawOut instanceof Float32Array ? rawOut : new Float32Array(2400);
    const audio = encodeFloat32Wav(samples, SAMPLE_RATE);
    const generationMs = Math.round(performance.now() - tStart);
    const durationSeconds = samples.length / SAMPLE_RATE;

    reply({ type: "audio", id: req.id, audio, durationSeconds, generationMs, firstAudioMs, totalAssetBytes });
  } catch (err) {
    reply({ type: "error", id: req.id, message: err instanceof Error ? err.message : String(err) });
  }
});
