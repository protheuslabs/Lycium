"use client";

import { useEffect, useMemo, useState } from "react";
import { Pause, Play, Square, Volume2, X } from "lucide-react";
import type { LibraryContentNode } from "@lycium/contracts";
import { normalizeEducationalText } from "../../runtime/educationalTextNormalization";

function extractReadableText(node: LibraryContentNode | null): string {
  if (!node?.blocks?.length) return "";
  return node.blocks
    .map((block) => {
      if ("text" in block && typeof block.text === "string") return block.text;
      if ("items" in block && Array.isArray(block.items)) return block.items.join(". ");
      return "";
    })
    .filter(Boolean)
    .join("\n\n");
}

export function LibraryAudioPlayer({
  section,
  onClose,
}: {
  section: LibraryContentNode | null;
  onClose: () => void;
}) {
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);

  const rawText = useMemo(() => {
    const selected = typeof window !== "undefined" ? window.getSelection()?.toString().trim() : "";
    return selected || extractReadableText(section);
  }, [section]);

  const stopSpeech = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setPlaying(false);
  };

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setPlaying(false);
    };
  }, [section?.id]);

  const handleTogglePlay = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (playing) {
      stopSpeech();
      return;
    }
    if (!rawText.trim()) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(normalizeEducationalText(rawText));
    utterance.rate = rate;
    utterance.onend = () => setPlaying(false);
    utterance.onerror = () => setPlaying(false);
    setPlaying(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="library-audio-player" role="region" aria-label="Audio reader">
      <Volume2 size={15} />
      <span className="library-audio-title">{section?.title || "Read aloud"}</span>
      <button type="button" onClick={handleTogglePlay} aria-label={playing ? "Pause audio" : "Play audio"}>
        {playing ? <Pause size={14} /> : <Play size={14} />}
      </button>
      <button type="button" onClick={stopSpeech} aria-label="Stop audio" disabled={!playing}>
        <Square size={13} />
      </button>
      <select aria-label="Playback speed" value={rate} onChange={(e) => setRate(Number(e.target.value))}>
        <option value={0.75}>0.75×</option>
        <option value={1}>1×</option>
        <option value={1.25}>1.25×</option>
        <option value={1.5}>1.5×</option>
      </select>
      <button type="button" aria-label="Close audio player" onClick={() => { stopSpeech(); onClose(); }}>
        <X size={14} />
      </button>
    </div>
  );
}
