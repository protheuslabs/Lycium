"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Pause, Play, Square, Volume2 } from "lucide-react";
import { DEFAULT_TEXT_READER_SETTINGS, estimateSpeechMinutes, normalizeTextReaderSettings } from "./textToSpeechReaderModel";
import type { TextReaderSettings } from "./textToSpeechReaderModel";

const STORAGE_KEY = "lycium-text-reader-v1";
type Playback = "idle" | "speaking" | "paused";
function readSettings(): TextReaderSettings {
  try { return normalizeTextReaderSettings(JSON.parse(localStorage.getItem(STORAGE_KEY) || "null")); } catch { return DEFAULT_TEXT_READER_SETTINGS; }
}

export function TextToSpeechReaderUtility() {
  const [settings, setSettings] = useState(DEFAULT_TEXT_READER_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [supported, setSupported] = useState(false);
  const [playback, setPlayback] = useState<Playback>("idle");
  const [position, setPosition] = useState(0);
  const [message, setMessage] = useState("");
  const utteranceId = useRef(0);
  const spokenTextRef = useRef("");

  useEffect(() => {
    setSettings(readSettings());
    setLoaded(true);
    const available = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
    setSupported(available);
    if (!available) return;
    const update = () => setVoices(window.speechSynthesis.getVoices());
    update();
    window.speechSynthesis.addEventListener("voiceschanged", update);
    return () => { utteranceId.current += 1; window.speechSynthesis.cancel(); window.speechSynthesis.removeEventListener("voiceschanged", update); };
  }, []);
  useEffect(() => { if (loaded) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch { setMessage("Settings could not be saved in this browser."); } } }, [settings, loaded]);

  const words = useMemo(() => settings.text.trim().split(/\s+/).filter(Boolean).length, [settings.text]);
  const minutes = estimateSpeechMinutes(settings.text, settings.rate);
  const currentText = spokenTextRef.current || settings.text;

  const start = () => {
    if (!supported) { setMessage("Read aloud is not supported in this browser."); return; }
    const text = settings.text.trim();
    if (!text) { setMessage("Paste or type some text to read aloud."); return; }
    const id = ++utteranceId.current;
    spokenTextRef.current = text;
    setPosition(0);
    setMessage("");
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = settings.rate;
    utterance.voice = voices.find(voice => voice.voiceURI === settings.voiceURI) ?? null;
    utterance.onboundary = event => {
      if (id !== utteranceId.current || !Number.isFinite(event.charIndex)) return;
      setPosition(Math.min(text.length, event.charIndex + ("charLength" in event && Number.isFinite(event.charLength) ? event.charLength : 1)));
    };
    utterance.onend = () => { if (id === utteranceId.current) { setPlayback("idle"); setPosition(text.length); } };
    utterance.onerror = event => { if (id === utteranceId.current && event.error !== "canceled" && event.error !== "interrupted") { setPlayback("idle"); setMessage("Speech playback failed. Try another voice or browser."); } };
    setPlayback("speaking");
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };
  const pause = () => { if (playback !== "speaking" || !supported) return; window.speechSynthesis.pause(); setPlayback("paused"); };
  const resume = () => { if (playback !== "paused" || !supported) return; window.speechSynthesis.resume(); setPlayback("speaking"); };
  const stop = () => { utteranceId.current += 1; if (supported) window.speechSynthesis.cancel(); setPlayback("idle"); setPosition(0); };

  return <section className="text-to-speech-reader" aria-label="Text-to-Speech Reader" aria-busy={!loaded}>
    <header><div><span><Volume2 size={18} aria-hidden="true"/> Read your text aloud</span><p>Use your device’s available speech voices. Text stays in this browser.</p></div><span className="text-reader-word-count">{words} words · about {minutes} min</span></header>
    <div className="text-reader-editor"><label><span>Text to read</span><textarea aria-label="Text to read" rows={10} maxLength={20_000} value={settings.text} onChange={event => { stop(); setSettings(current => ({ ...current, text: event.target.value })); }} placeholder="Paste or type an article, assignment, or study passage…"/></label>
      <div className="text-reader-controls"><label>Voice<select aria-label="Speech voice" value={settings.voiceURI} onChange={event => { stop(); setSettings(current => ({ ...current, voiceURI: event.target.value })); }}><option value="">Device default</option>{voices.map(voice => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} · {voice.lang}{voice.default ? " · default" : ""}</option>)}</select></label><label><span>Reading speed · <span>{settings.rate.toFixed(1)}×</span></span><input id="speech-rate" aria-label="Reading speed" type="range" min="0.6" max="2" step="0.1" value={settings.rate} onChange={event => { stop(); setSettings(current => ({ ...current, rate: Number(event.target.value) })); }}/></label></div>
      <div className="text-reader-buttons"><button type="button" onClick={start} disabled={!supported || !settings.text.trim()}><Play size={15}/> Start reading</button>{playback === "speaking" ? <button type="button" onClick={pause}><Pause size={15}/> Pause</button> : playback === "paused" ? <button type="button" onClick={resume}><Play size={15}/> Resume</button> : null}<button type="button" onClick={stop} disabled={playback === "idle"}><Square size={14}/> Stop</button></div>
      <p className="text-reader-status" role="status">{message || (playback === "speaking" ? "Reading aloud" : playback === "paused" ? "Reading paused" : supported ? "Ready" : "Read aloud is not supported in this browser.")}</p>
      {playback !== "idle" && <div className="text-reader-preview" aria-label="Spoken text preview" aria-live="off"><BookOpen size={15} aria-hidden="true"/><p>{currentText.slice(0, Math.min(position, currentText.length))}<mark>{currentText.slice(Math.min(position, currentText.length), Math.min(position + 80, currentText.length))}</mark>{currentText.slice(Math.min(position + 80, currentText.length))}</p></div>}
    </div>
  </section>;
}
