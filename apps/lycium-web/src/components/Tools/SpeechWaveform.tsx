"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type WaveformSegment = { id: string; status: string; audio?: Blob; durationSeconds?: number };
type Props = { segments: readonly WaveformSegment[]; elapsedSeconds: number };

/** Amplitude bars are computed from generated audio, never decorative placeholders. */
export default function SpeechWaveform({ segments, elapsedSeconds }: Props) {
  const currentSegments = useRef(segments);
  currentSegments.current = segments;
  const [peaks, setPeaks] = useState<number[]>([]);
  const signature = useMemo(() => segments.map(segment => `${segment.id}:${segment.status === "ready" ? "ready" : "pending"}:${segment.audio?.size ?? 0}:${segment.durationSeconds ?? 0}`).join("|"), [segments]);

  useEffect(() => {
    let cancelled = false;
    const ready = currentSegments.current.filter(segment => segment.status === "ready" && segment.audio);
    if (!ready.length || typeof window === "undefined" || !window.AudioContext) { setPeaks([]); return; }
    const context = new AudioContext();
    void (async () => {
      const count = 144;
      const envelope = Array.from({ length: count }, () => 0);
      const durations = ready.map(segment => Math.max(0.01, segment.durationSeconds ?? 0));
      const total = durations.reduce((sum, duration) => sum + duration, 0);
      let offset = 0;
      try {
        for (let index = 0; index < ready.length; index += 1) {
          if (cancelled) return;
          const segment = ready[index]!;
          const buffer = await context.decodeAudioData(await segment.audio!.arrayBuffer());
          const duration = durations[index]!;
          const firstBin = Math.min(count - 1, Math.floor(offset / total * count));
          const lastBin = Math.min(count, Math.max(firstBin + 1, Math.ceil((offset + duration) / total * count)));
          const samples = buffer.getChannelData(0);
          for (let bin = firstBin; bin < lastBin; bin += 1) {
            const first = Math.max(0, Math.floor((bin / count * total - offset) / duration * samples.length));
            const last = Math.min(samples.length, Math.max(first + 1, Math.floor(((bin + 1) / count * total - offset) / duration * samples.length)));
            const stride = Math.max(1, Math.floor((last - first) / 160));
            let peak = 0;
            for (let sample = first; sample < last; sample += stride) peak = Math.max(peak, Math.abs(samples[sample]!));
            envelope[bin] = Math.max(envelope[bin]!, peak);
          }
          offset += duration;
        }
        if (!cancelled) setPeaks(envelope.map(peak => Math.max(0.06, Math.min(1, peak))));
      } catch {
        if (!cancelled) setPeaks([]);
      } finally {
        await context.close().catch(() => undefined);
      }
    })();
    return () => { cancelled = true; void context.close().catch(() => undefined); };
  }, [signature]);

  const duration = segments.reduce((sum, segment) => sum + (segment.status === "ready" && segment.audio ? segment.durationSeconds ?? 0 : 0), 0);
  const progress = duration > 0 ? Math.min(1, Math.max(0, elapsedSeconds / duration)) : 0;
  return <section className="tts-waveform-panel" aria-label="Generated audio waveform">
    {peaks.length ? <div className="tts-waveform" role="img" aria-label={`Waveform computed from generated audio, ${duration.toFixed(1)} seconds ready`}>
      {peaks.map((peak, index) => <span key={index} className={index / peaks.length <= progress ? "is-played" : undefined} style={{ height: `${Math.max(6, peak * 100)}%` }} />)}
    </div> : <div className="tts-waveform-empty">Generate audio to see its waveform.</div>}
  </section>;
}
