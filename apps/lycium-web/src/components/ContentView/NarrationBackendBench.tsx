"use client";

import { useEffect, useRef, useState } from "react";
import { getBrowserKokoroNarration } from "../../runtime/browserKokoroNarration";

const SAMPLE = "Chlorine-37 contains seventeen protons, twenty neutrons, and seventeen electrons when the atom is neutral. Its isotope identity comes from the neutron count.";
const VARIANTS = [
  { id: "webgpu-fp32", label: "WebGPU · fp32", backend: "webgpu", precision: "fp32" },
  { id: "webgpu-fp16", label: "WebGPU · fp16", backend: "webgpu", precision: "fp16" },
  { id: "wasm-q8", label: "WASM · q8", backend: "wasm", precision: "q8" },
  { id: "wasm-q4", label: "WASM · q4", backend: "wasm", precision: "q4" },
  { id: "wasm-q4f16", label: "WASM · q4f16", backend: "wasm", precision: "q4f16" },
] as const;

type Result = {
  label: string;
  device: string;
  precision: string;
  modelLoadMs: number | null;
  downloadMs: number | null;
  initializationMs: number | null;
  modelReused: boolean;
  generationMs: number;
  audioSeconds: number;
  realTimeFactor: number;
  tabHeapBytes: number | null;
  audioUrl: string;
};

function elapsed(ms: number | null) {
  return ms === null ? "Not reported" : ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${Math.round(ms)} ms`;
}

export default function NarrationBackendBench() {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const urls = useRef<string[]>([]);

  useEffect(() => () => { for (const url of urls.current) URL.revokeObjectURL(url); }, []);

  const run = async (variant: typeof VARIANTS[number]) => {
    setBusy(true);
    setStatus(`Loading ${variant.label}…`);
    let modelLoadMs: number | null = null;
    let downloadMs: number | null = null;
    let initializationMs: number | null = null;
    let modelReused = false;
    try {
      const segment = await getBrowserKokoroNarration(SAMPLE, {
        backend: variant.backend,
        precision: variant.precision,
        useCache: false,
        priority: 0,
        onProgress: progress => {
          if (progress.modelLoadMs !== undefined) modelLoadMs = progress.modelLoadMs;
          if (progress.downloadMs !== undefined) downloadMs = progress.downloadMs;
          if (progress.initializationMs !== undefined) initializationMs = progress.initializationMs;
          if (progress.modelReused !== undefined) modelReused = progress.modelReused;
          if (progress.phase === "loading-model") setStatus(`Loading ${variant.label}${progress.progress === undefined ? "…" : ` · ${Math.round(progress.progress)}%`}`);
          else if (progress.phase === "initializing-model") setStatus(`Initializing ${variant.label}…`);
          else if (progress.phase === "queued") setStatus(`${variant.label} · queued (${progress.queueDepth ?? 0})`);
          else if (progress.phase === "generating") setStatus(`${variant.label} · generating…`);
        },
      });
      const audioUrl = URL.createObjectURL(segment.audio);
      urls.current.push(audioUrl);
      const memory = (performance as Performance & { memory?: { usedJSHeapSize?: number } }).memory?.usedJSHeapSize;
      setResults(current => [{
        label: variant.label,
        device: segment.device,
        precision: segment.precision,
        modelLoadMs,
        downloadMs,
        initializationMs,
        modelReused,
        generationMs: segment.generationMs,
        audioSeconds: segment.durationSeconds,
        realTimeFactor: segment.durationSeconds > 0 ? segment.generationMs / (segment.durationSeconds * 1000) : Infinity,
        tabHeapBytes: typeof memory === "number" ? memory : null,
        audioUrl,
      }, ...current]);
      setStatus(`${variant.label} complete.`);
    } catch (error) {
      setStatus(`${variant.label} failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setBusy(false);
    }
  };

  return <section aria-labelledby="narration-backend-bench-title" style={{ marginTop: 24, padding: 16, border: "1px solid var(--border-subtle, #8885)", borderRadius: 12 }}>
    <h2 id="narration-backend-bench-title">Backend and precision comparison</h2>
    <p>Run one variant at a time. Stop the lecture before comparing. Each run uses the same sample and bypasses the audio cache.</p>
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {VARIANTS.map(variant => <button key={variant.id} type="button" disabled={busy} onClick={() => void run(variant)}>{variant.label}</button>)}
    </div>
    <p role="status" aria-live="polite">{status}</p>
    <p>Supported Kokoro.js weight options: fp32, fp16, q8, q4, q4f16. A failed run is reported instead of silently changing backends.</p>
    {results.map((result, index) => <article key={`${result.label}-${index}`} style={{ marginTop: 12, padding: 12, border: "1px solid var(--border-subtle, #8885)", borderRadius: 8 }}>
      <strong>{result.label} · used {result.device} {result.precision}</strong>
      <p>Generation {elapsed(result.generationMs)} · audio {result.audioSeconds.toFixed(2)} s · RTF {result.realTimeFactor.toFixed(3)}</p>
      <p>{result.modelReused ? "Already loaded in this worker" : `Model load ${elapsed(result.modelLoadMs)} · download ${elapsed(result.downloadMs)} · initialization ${elapsed(result.initializationMs)}`} · tab JS heap {result.tabHeapBytes === null ? "unavailable" : `${(result.tabHeapBytes / 1024 / 1024).toFixed(0)} MiB`}</p>
      <audio controls preload="none" src={result.audioUrl} aria-label={`Listen to ${result.label} sample`} />
    </article>)}
  </section>;
}
