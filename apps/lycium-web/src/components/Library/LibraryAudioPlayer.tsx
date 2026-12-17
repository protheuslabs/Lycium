"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Square, Volume2, X } from "lucide-react";
import type { LibraryContentNode } from "@lycium/contracts";
import { normalizeEducationalText } from "../../runtime/educationalTextNormalization";

function sectionText(node: LibraryContentNode | null): string {
  return (node?.blocks ?? []).map(block => {
    if ("text" in block && typeof block.text === "string") return block.text;
    if ("items" in block && Array.isArray(block.items)) return block.items.join(". ");
    return "";
  }).filter(Boolean).join("\n\n");
}

export function LibraryAudioPlayer({ section, pageText, pageNumber, onClose, onSentence }: { section: LibraryContentNode | null; pageText?: string; pageNumber?: number; onClose: () => void; onSentence?: (sentence: string) => void }) {
  const [state, setState] = useState<"idle" | "playing" | "paused">("idle");
  const [rate, setRate] = useState(1);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceId, setVoiceId] = useState("");
  const [selection, setSelection] = useState("");
  const [error, setError] = useState("");
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const remaining = useRef<string[]>([]);
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  const text = selection || (pageText !== undefined ? pageText : sectionText(section));
  const spokenSource = useRef(text);

  const stop = () => {
    utterance.current = null;
    remaining.current = [];
    onSentence?.("");
    if (supported) window.speechSynthesis.cancel();
    setState("idle");
  };
  useEffect(() => {
    if (spokenSource.current === text) return;
    spokenSource.current = text;
    utterance.current = null;
    remaining.current = [];
    if (supported) window.speechSynthesis.cancel();
    onSentence?.("");
    setState("idle");
  }, [text, supported, onSentence]);
  useEffect(() => {
    if (!supported) return;
    const synth = window.speechSynthesis;
    const updateVoices = () => setVoices(synth.getVoices());
    const updateSelection = () => {
      const selected = window.getSelection();
      const anchor = selected?.anchorNode;
      const element = anchor instanceof Element ? anchor : anchor?.parentElement;
      if (element?.closest(".library-pdf-text-layer, .library-content-column")) setSelection(selected?.toString().trim() ?? "");
    };
    updateVoices();
    updateSelection();
    synth.addEventListener("voiceschanged", updateVoices);
    document.addEventListener("selectionchange", updateSelection);
    return () => {
      synth.removeEventListener("voiceschanged", updateVoices);
      document.removeEventListener("selectionchange", updateSelection);
      utterance.current = null;
      synth.cancel();
      onSentence?.("");
    };
  }, [supported, section?.id]);

  const speakNext = () => {
    const sentence = remaining.current.shift();
    if (!sentence) { utterance.current = null; onSentence?.(""); setState("idle"); return; }
    onSentence?.(sentence);
    const speech = new SpeechSynthesisUtterance(normalizeEducationalText(sentence));
    speech.rate = rate;
    speech.voice = voices.find(voice => voice.voiceURI === voiceId) ?? null;
    utterance.current = speech;
    speech.onend = () => { if (utterance.current === speech) speakNext(); };
    speech.onerror = event => {
      if (utterance.current !== speech) return;
      utterance.current = null;
      remaining.current = [];
      onSentence?.("");
      setState("idle");
      if (event.error !== "canceled" && event.error !== "interrupted") setError("Device speech could not play this text.");
    };
    setState("playing");
    window.speechSynthesis.speak(speech);
  };
  const start = () => {
    remaining.current = text.split(/\n+/).flatMap(line => line.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)|[^.!?]+$/g) ?? []).map(part => part.trim()).filter(Boolean);
    speakNext();
  };
  const toggle = () => {
    if (!supported) { setError("Device speech is unavailable in this browser."); return; }
    const synth = window.speechSynthesis;
    if (state === "playing") { synth.pause(); setState("paused"); return; }
    if (state === "paused" && utterance.current) { synth.resume(); setState("playing"); return; }
    if (!text.trim()) { setError("Select readable text in the document first."); return; }
    setError("");
    synth.cancel();
    start();
  };
  return <div className="library-audio-player" role="region" aria-label="Audio reader">
    <Volume2 size={15}/><span className="library-audio-title">{selection ? "Selected text" : pageText && pageNumber ? `PDF page ${pageNumber}` : section?.title || "Read aloud"}</span>
    <button type="button" onClick={toggle} disabled={!supported || (!text && state === "idle")} aria-label={state === "playing" ? "Pause audio" : state === "paused" ? "Resume audio" : "Play audio"}>
      {state === "playing" ? <Pause size={14}/> : <Play size={14}/>}
    </button>
    <button type="button" onClick={stop} aria-label="Stop audio" disabled={state === "idle"}><Square size={13}/></button>
    <button type="button" onClick={() => {
      stop();
      if (!supported || !text.trim()) return;
      start();
    }} aria-label="Restart audio" disabled={state === "idle"}><RotateCcw size={14}/></button>
    <select aria-label="Reading voice" value={voiceId} disabled={state !== "idle"} onChange={event => setVoiceId(event.target.value)}>
      <option value="">Default voice</option>{voices.map(voice => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} ({voice.lang})</option>)}
    </select>
    <select aria-label="Playback speed" value={rate} disabled={state !== "idle"} onChange={event => setRate(Number(event.target.value))}>
      {[.75, 1, 1.25, 1.5, 2].map(value => <option key={value} value={value}>{value}×</option>)}
    </select>
    <button type="button" onClick={() => { stop(); onClose(); }} aria-label="Close audio player"><X size={14}/></button>
    {(!supported || error) && <span role="status">{error || "Device speech is unavailable in this browser."}</span>}
  </div>;
}
