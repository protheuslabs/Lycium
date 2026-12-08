"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AudioLines, Download, LoaderCircle, Sparkles, Square } from "lucide-react";
import { SPEECH_MODELS, generateSpeech, listSpeechVoices, loadSpeechModel, type SpeechProgress } from "../../runtime/speechService";
import { assembleWav } from "./textToSpeechAudio";
import { STORAGE_KEY } from "./textToSpeechReaderSettings";
import "./speechReader.css";

export function SpeechReaderUtility() {
  const model = SPEECH_MODELS[0];
  const voices = useMemo(() => listSpeechVoices(model.id), [model.id]);
  const [text, setText] = useState("");
  const [voiceId, setVoiceId] = useState("af_bella");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<SpeechProgress | null>(null);
  const [audioUrl, setAudioUrl] = useState("");
  const [status, setStatus] = useState("");
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as { voiceId?: string };
      if (saved.voiceId && voices.some(voice => voice.id === saved.voiceId)) setVoiceId(saved.voiceId);
    } catch { /* Preferences are optional; retain the default voice. */ }
    return () => { controller.current?.abort(); };
  }, [voices]);

  useEffect(() => {
    return () => { if (audioUrl) URL.revokeObjectURL(audioUrl); };
  }, [audioUrl]);

  async function generate() {
    if (!text.trim() || busy) return;
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true); setStatus(""); setProgress(null);
    try {
      await loadSpeechModel(model.id, { backend: "auto", precision: "fp32", signal: abort.signal, onProgress: setProgress });
      const speech = await generateSpeech(text.trim(), { modelId: model.id, voiceId, backend: "auto", precision: "fp32", signal: abort.signal, onProgress: setProgress });
      const wav = await assembleWav([speech.audio]);
      setAudioUrl(URL.createObjectURL(wav));
      setStatus("Audio is ready. It was generated locally in this browser.");
    } catch (error) {
      if (!abort.signal.aborted) setStatus(`Speech generation failed: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      if (controller.current === abort) controller.current = null;
      setBusy(false); setProgress(null);
    }
  }

  return <div className="speech-reader">
    <header><div><span><AudioLines size={18}/> Speech Reader</span><p>Quick neural narration for a passage.</p></div><Link href="/tools/speech">Open Speech Studio</Link></header>
    <label className="speech-reader-text">Text to read<textarea value={text} onChange={event => setText(event.target.value)} placeholder="Paste a passage…" rows={6} maxLength={20000}/><small>{text.length.toLocaleString()} / 20,000 characters</small></label>
    <label className="speech-reader-voice">Voice<select value={voiceId} onChange={event => { const next = event.target.value; setVoiceId(next); try { const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...saved, voiceId: next })); } catch { /* A voice choice still works when storage is unavailable. */ } }}>{voices.map(voice => <option key={voice.id} value={voice.id}>{voice.name} · {voice.accent}</option>)}</select></label>
    <div className="speech-reader-actions">{busy ? <button type="button" onClick={() => controller.current?.abort()}><Square size={15}/> Cancel</button> : <button type="button" className="primary" disabled={!text.trim()} onClick={() => void generate()}><Sparkles size={15}/> Generate locally</button>}{audioUrl && <a className="speech-reader-download" href={audioUrl} download="lycium-speech.wav"><Download size={15}/> Download WAV</a>}</div>
    {busy && <p className="speech-reader-status" aria-live="polite"><LoaderCircle size={15} className="speech-reader-spin"/>{progress?.phase === "loading-model" ? `Loading model${typeof progress.progress === "number" ? ` · ${Math.round(progress.progress)}%` : "…"}` : progress?.phase === "queued" ? "Waiting for the local speech engine…" : "Generating neural speech…"}</p>}
    {audioUrl && <audio controls preload="metadata" src={audioUrl} aria-label="Generated speech"/>}
    {status && <p className="speech-reader-message" role={status.startsWith("Speech generation failed") ? "alert" : "status"}>{status}</p>}
  </div>;
}
