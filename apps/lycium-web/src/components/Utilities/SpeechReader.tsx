"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AudioLines, Download, LoaderCircle, Sparkles, Square } from "lucide-react";
import { SPEECH_MODELS, generateSpeech, listSpeechVoices, loadSpeechModel, type SpeechProgress } from "../../runtime/speechService";
import { assembleWav, inspectWaveBlob } from "./textToSpeechAudio";
import { activeTimedSentenceIndex, splitSpeechSentences, type TimedSpeechSentence } from "./textToSpeechReaderModel";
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
  const [timedSentences, setTimedSentences] = useState<TimedSpeechSentence[]>([]);
  const [activeSentence, setActiveSentence] = useState(-1);
  const [status, setStatus] = useState("");
  const controller = useRef<AbortController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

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

  function invalidateAudio() {
    setAudioUrl(""); setTimedSentences([]); setActiveSentence(-1); setStatus("");
  }

  async function generate() {
    if (!text.trim() || busy) return;
    const abort = new AbortController();
    controller.current = abort;
    invalidateAudio();
    setBusy(true); setProgress(null);
    try {
      await loadSpeechModel(model.id, { backend: "auto", precision: "fp32", signal: abort.signal, onProgress: setProgress });
      const rawSentences = splitSpeechSentences(text.trim());
      const sentenceList = rawSentences.length ? rawSentences : [text.trim()];
      const blobs: Blob[] = [];
      const timings: TimedSpeechSentence[] = [];
      let cursorSec = 0;
      for (let i = 0; i < sentenceList.length; i += 1) {
        const sentenceText = sentenceList[i]!;
        const speech = await generateSpeech(sentenceText, { modelId: model.id, voiceId, backend: "auto", precision: "fp32", signal: abort.signal, onProgress: setProgress });
        const wavMeta = await inspectWaveBlob(speech.audio);
        blobs.push(speech.audio);
        timings.push({ index: i, text: sentenceText, startSec: cursorSec, endSec: cursorSec + wavMeta.durationSeconds });
        cursorSec += wavMeta.durationSeconds;
      }
      const wav = await assembleWav(blobs);
      if (abort.signal.aborted) return;
      setTimedSentences(timings);
      setAudioUrl(URL.createObjectURL(wav));
      setStatus("Audio is ready. It was generated locally in this browser.");
    } catch (error) {
      if (!abort.signal.aborted) setStatus(`Speech generation failed: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      if (controller.current === abort) controller.current = null;
      if (abort.signal.aborted) setStatus("Generation cancelled. You can try again.");
      setBusy(false); setProgress(null);
    }
  }

  const syncSentenceFromAudio = (currentTime: number) => {
    setActiveSentence(activeTimedSentenceIndex(timedSentences, currentTime));
  };

  const jumpToSentence = (sentence: TimedSpeechSentence) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = sentence.startSec;
    setActiveSentence(sentence.index);
    void audio.play().catch(() => {});
  };

  return <div className="speech-reader">
    <header><div><span><AudioLines size={18}/> Speech Reader</span><p>Quick neural narration for a passage.</p></div><Link href="/tools/speech">Open Speech Studio</Link></header>
    <label className="speech-reader-text">Text to read<textarea value={text} disabled={busy} onChange={event => { setText(event.target.value); invalidateAudio(); }} placeholder="Paste a passage…" rows={6} maxLength={20000}/><small>{text.length.toLocaleString()} / 20,000 characters</small></label>
    <label className="speech-reader-voice">Voice<select disabled={busy} value={voiceId} onChange={event => { const next = event.target.value; setVoiceId(next); invalidateAudio(); try { const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...saved, voiceId: next })); } catch { /* A voice choice still works when storage is unavailable. */ } }}>{voices.map(voice => <option key={voice.id} value={voice.id}>{voice.name} · {voice.accent}</option>)}</select></label>
    <div className="speech-reader-actions">{busy ? <button type="button" onClick={() => controller.current?.abort()}><Square size={15}/> Cancel</button> : <button type="button" className="primary" disabled={!text.trim()} onClick={() => void generate()}><Sparkles size={15}/> Generate locally</button>}{audioUrl && <a className="speech-reader-download" href={audioUrl} download="lycium-speech.wav"><Download size={15}/> Download WAV</a>}</div>
    {busy && <p className="speech-reader-status" aria-live="polite"><LoaderCircle size={15} className="speech-reader-spin"/>{progress?.phase === "loading-model" ? `Loading model${typeof progress.progress === "number" ? ` · ${Math.round(progress.progress)}%` : "…"}` : progress?.phase === "queued" ? "Waiting for the local speech engine…" : "Generating neural speech…"}</p>}
    {audioUrl && <audio ref={audioRef} controls preload="metadata" src={audioUrl} aria-label="Generated speech" onTimeUpdate={event => syncSentenceFromAudio(event.currentTarget.currentTime)} onSeeked={event => syncSentenceFromAudio(event.currentTarget.currentTime)} onPlay={event => syncSentenceFromAudio(event.currentTarget.currentTime)} onEnded={() => setActiveSentence(-1)}/>}
    {audioUrl && timedSentences.length > 0 && <div className="speech-reader-transcript" role="region" aria-label="Synchronized spoken sentences">
      {timedSentences.map(sentence => (
        <button key={sentence.index} type="button" className={activeSentence === sentence.index ? "is-active" : undefined} aria-current={activeSentence === sentence.index ? "true" : undefined} onClick={() => jumpToSentence(sentence)}>
          {sentence.text}
        </button>
      ))}
    </div>}
    {status && <p className="speech-reader-message" role={status.startsWith("Speech generation failed") ? "alert" : "status"}>{status}</p>}
  </div>;
}
