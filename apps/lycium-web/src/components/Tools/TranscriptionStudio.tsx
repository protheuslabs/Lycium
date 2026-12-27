"use client";

import { useEffect, useRef, useState } from "react";
import { deckFromPreview, exportDeckJson, downloadText } from "../Flashcards/flashcardImport";
import { Download, Mic, Square, Upload } from "lucide-react";
import { ASR_MODELS, transcribeAudioChunk, unloadAsrModel, type AsrProgress, type TranscriptChunk } from "../../runtime/asrService";
import { chunkMonoAudio, decodeAudioBlobToMono16k } from "../../runtime/audioProcessing";
import "../Utilities/studentUtilities.css";

function formatSrtTime(seconds: number): string {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const rem = ms % 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(rem).padStart(3, "0")}`;
}

export function TranscriptionStudio() {
  const [modelId, setModelId] = useState(ASR_MODELS[0]!.id);
  const [backend, setBackend] = useState<"auto" | "webgpu" | "wasm">("auto");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [progress, setProgress] = useState<AsrProgress | null>(null);
  const [filter, setFilter] = useState("");
  const [segments, setSegments] = useState<TranscriptChunk[]>([]);
  const [status, setStatus] = useState("Load an audio file or record a voice note to transcribe locally.");
  const [error, setError] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mounted = useRef(true);
  const requesting = useRef(false);
  const [requestingMic, setRequestingMic] = useState(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      abortRef.current?.abort();
      const recorder = mediaRef.current;
      if (recorder) {
        recorder.onstop = null;
        if (recorder.state !== "inactive") recorder.stop();
      }
      streamRef.current?.getTracks().forEach(track => track.stop());
    };
  }, []);

  const runTranscription = async (blob: Blob, label: string) => {
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setError("");
    setSegments([]);
    setFilter("");
    setStatus(`Decoding and resampling ${label} to 16 kHz mono…`);
    try {
      const { samples, durationSeconds } = await decodeAudioBlobToMono16k(blob);
      const windows = chunkMonoAudio(samples, 16_000, 30, 2);
      const collected: TranscriptChunk[] = [];
      for (let i = 0; i < windows.length; i += 1) {
        if (controller.signal.aborted) break;
        setStatus(`Transcribing chunk ${i + 1} of ${windows.length} (${Math.round(durationSeconds)}s total)…`);
        const res = await transcribeAudioChunk(windows[i]!.samples, {
          modelId,
          backend,
          startSec: windows[i]!.startSec,
          signal: controller.signal,
          onProgress: setProgress,
        });
        collected.push(...(res.chunks.length ? res.chunks : res.text ? [{ startSec: windows[i]!.startSec, endSec: Math.min(durationSeconds, windows[i]!.startSec + windows[i]!.samples.length / 16_000), text: res.text }] : []));
        setSegments([...collected]);
      }
      if (mounted.current) setStatus(controller.signal.aborted ? "Transcription canceled. Completed segments retained." : `Transcribed ${collected.length} segment(s) locally.`);
    } catch (err) {
      if (controller.signal.aborted && mounted.current) setStatus("Transcription canceled. Completed segments retained.");
      if (!controller.signal.aborted && mounted.current) setError(err instanceof Error ? err.message : "Transcription failed.");
    } finally {
      abortRef.current = null;
      if (mounted.current) { setBusy(false); setProgress(null); }
    }
  };

  const toggleRecording = async () => {
    if (recording && mediaRef.current) {
      mediaRef.current.stop();
      setRecording(false);
      setBusy(true);
      return;
    }
    if (requesting.current || busy) return;
    requesting.current = true;
    setRequestingMic(true);
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) { stream.getTracks().forEach(track => track.stop()); return; }
      streamRef.current = stream;
      const rec = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      rec.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data); };
      rec.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        streamRef.current = null;
        mediaRef.current = null;
        if (mounted.current) void runTranscription(new Blob(chunks, { type: rec.mimeType || "audio/webm" }), "voice recording");
      };
      mediaRef.current = rec;
      rec.start();
      setRecording(true);
      setStatus("Recording microphone… click Stop to transcribe.");
    } catch (err) {
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      if (mounted.current) setError(err instanceof Error ? err.message : "Microphone access was denied.");
    } finally {
      requesting.current = false;
      if (mounted.current) setRequestingMic(false);
    }
  };

  const downloadFile = (ext: "txt" | "srt") => {
    const content = ext === "txt"
      ? segments.map(s => s.text).join(" ")
      : segments.map((s, i) => `${i + 1}\n${formatSrtTime(s.startSec)} --> ${formatSrtTime(s.endSec)}\n${s.text}\n`).join("\n");
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `transcript.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  function exportNotebook() {
    const cells = segments.map(s => ({ cell_type: "markdown", metadata: {}, source: [`**${formatSrtTime(s.startSec)}** ${s.text}`] }));
    downloadText(JSON.stringify({ nbformat: 4, nbformat_minor: 5, metadata: {}, cells: cells.map(c => ({ ...c, id: crypto.randomUUID() })) }, null, 2), "transcript.ipynb");
  }
  function exportCards() {
    const cards = segments.filter(s => s.text.trim()).map(s => ({ front: `Transcript at ${formatSrtTime(s.startSec)}`, back: s.text }));
    const deck = deckFromPreview({ title: "Lecture transcript", description: "Timestamped transcript excerpts", cards, duplicates: 0 });
    downloadText(exportDeckJson(deck), "lecture-transcript.json");
  }

  return (
    <div style={{ maxWidth: 820, margin: "0 auto", padding: "clamp(1rem, 3vw, 2rem)" }}>
      <div className="utility-chemistry">
        <div className="utility-subgrid">
          <label className="utility-chem-field">
            <span>ASR Model</span>
            <select value={modelId} disabled={busy} onChange={e => setModelId(e.target.value)}>
              {ASR_MODELS.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </label>
          <label className="utility-chem-field">
            <span>Backend</span>
            <select value={backend} disabled={busy} onChange={e => setBackend(e.target.value as "auto" | "webgpu" | "wasm")}>
              <option value="auto">Automatic (WebGPU → WASM)</option>
              <option value="webgpu">WebGPU</option>
              <option value="wasm">WASM (CPU)</option>
            </select>
          </label>
        </div>

        <div className="utility-row-actions">
          <label className="utility-chem-action" style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
            <Upload size={15} /> Load audio file
            <input type="file" accept="audio/*" hidden disabled={busy || recording || requestingMic} onChange={e => { const f = e.target.files?.[0]; e.currentTarget.value = ""; if (f) void runTranscription(f, f.name); }} />
          </label>
          <button type="button" className="utility-primary-button" disabled={busy || requestingMic} onClick={() => void toggleRecording()}>
            {requestingMic ? "Requesting microphone…" : recording ? <><Square size={14} /> Stop recording</> : <><Mic size={14} /> Record voice note</>}
          </button>
          {busy && <button type="button" className="utility-chip" onClick={() => abortRef.current?.abort()}>Cancel</button>}
          {!busy && !recording && !requestingMic && <button type="button" className="utility-chip" onClick={() => { unloadAsrModel(); setStatus("ASR worker unloaded."); }}>Unload model</button>}
        </div>

        {progress && typeof progress.progress === "number" && (
          <progress max={100} value={progress.progress} style={{ width: "100%" }} aria-label="ASR model load progress" />
        )}
        {error && <p role="alert">{error}</p>}
        <p role="status" style={{ fontSize: ".82rem", color: "var(--lycium-color-text-muted)" }}>{status}</p>

        {segments.length > 0 && (
          <>
            <div className="utility-list-card" style={{ maxHeight: 360, overflow: "auto" }}>
              <label>Search segments <input aria-label="Search transcript segments" value={filter} onChange={e => setFilter(e.target.value)}/></label>
              {segments.map((seg, i) => !seg.text.toLowerCase().includes(filter.toLowerCase()) ? null : (
                <div key={i} className="utility-list-row" style={{ alignItems: "flex-start" }}>
                  <code style={{ flex: "0 0 auto" }}>{formatSrtTime(seg.startSec).slice(0, 8)}</code>
                  <textarea aria-label={`Transcript segment ${i + 1}`} style={{ flex: 1 }} value={seg.text} disabled={busy}
                    onChange={e => setSegments(current => current.map((s, index) => index === i ? { ...s, text: e.target.value } : s))}/>
                </div>
              ))}
            </div>
            <div className="utility-row-actions">
              <button type="button" className="utility-chem-action" onClick={exportNotebook}>Export notebook</button>
              <button type="button" className="utility-chem-action" onClick={exportCards}>Export flashcards</button>
              <button type="button" className="utility-chem-action" onClick={() => downloadFile("txt")}><Download size={14} /> Download .txt</button>
              <button type="button" className="utility-chem-action" onClick={() => downloadFile("srt")}><Download size={14} /> Download .srt</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
