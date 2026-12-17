"use client";
import { useState } from "react";
import { audioSpectrum } from "../../runtime/audioSpectrum";
import type { AudioStudioAudioEngine } from "../../runtime/audioStudioAudioEngine";
import type { AudioClip } from "../../runtime/audioStudioModel";
export function AudioSpectrumPanel({ engine, clip, playheadUs }: { engine: AudioStudioAudioEngine; clip: AudioClip; playheadUs: number }) {
  const [bins, setBins] = useState<ReturnType<typeof audioSpectrum>>([]);
  function analyze() {
    const source = engine.getDecodedAssets().get(clip.assetId);
    if (!source?.channels[0]) return;
    const offset = Math.min(clip.sourceEndUs, clip.sourceStartUs + Math.max(0, playheadUs - clip.positionUs) * clip.playbackRate);
    setBins(audioSpectrum(source.channels[0], source.sampleRate, offset / 1_000_000));
  }
  return <section className="audio-studio-spectrum" aria-label="Frequency spectrum">
    <h3>Frequency spectrum</h3>
    <button type="button" onClick={analyze}>Analyze playhead</button>
    {bins.length > 0 && <svg viewBox="0 0 256 92" role="img" aria-label="Frequency magnitude in decibels">
      {bins.map((bin, i) => <rect key={i} x={i*4} y={90-(bin.db+90)} width="3" height={Math.max(1,bin.db+90)} fill="currentColor"><title>{Math.round(bin.hz)} Hz · {bin.db.toFixed(1)} dB</title></rect>)}
    </svg>}
    <small>Windowed spectrum of the original clip at the playhead.</small>
  </section>;
}
