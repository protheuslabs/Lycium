"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

type WaveformSegment = {
  id: string;
  status: string;
  audio?: Blob;
  durationSeconds?: number;
};

type Envelope = { peaks: Float32Array; durationSeconds: number };
type Props = {
  segments: readonly WaveformSegment[];
  elapsedSeconds: number;
  readyDuration?: number;
  isPlaying?: boolean;
  onSeekToTime?: (seconds: number, resume?: boolean) => void;
};

const envelopeCache = new WeakMap<Blob, Promise<Envelope>>();
let decodeContext: AudioContext | undefined;

function getEnvelope(blob: Blob): Promise<Envelope> {
  const cached = envelopeCache.get(blob);
  if (cached) return cached;
  const pending = (async () => {
    if (typeof window === "undefined" || !window.AudioContext) throw new Error("Audio decoding is unavailable.");
    decodeContext ??= new window.AudioContext();
    const buffer = await decodeContext.decodeAudioData(await blob.arrayBuffer());
    const bins = Math.max(32, Math.min(65_536, Math.ceil(buffer.duration * 24)));
    const peaks = new Float32Array(bins);
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index));
    for (let bin = 0; bin < bins; bin += 1) {
      const start = Math.floor((bin * buffer.length) / bins);
      const end = Math.max(start + 1, Math.floor(((bin + 1) * buffer.length) / bins));
      let peak = 0;
      let squareSum = 0;
      let count = 0;
      for (let sample = start; sample < end && sample < buffer.length; sample += 1) {
        for (const channel of channels) {
          const amplitude = Math.abs(channel[sample] ?? 0);
          peak = Math.max(peak, amplitude);
          squareSum += amplitude * amplitude;
          count += 1;
        }
      }
      peaks[bin] = Math.min(1, Math.max(peak * 0.72, Math.sqrt(squareSum / Math.max(1, count)) * 1.18));
    }
    return { peaks, durationSeconds: buffer.duration };
  })();
  envelopeCache.set(blob, pending);
  return pending;
}

function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  return Math.floor(safe / 60) + ":" + String(safe % 60).padStart(2, "0");
}

export default function SpeechWaveform({ segments, elapsedSeconds, readyDuration, isPlaying = false, onSeekToTime }: Props) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const envelopesRef = useRef(new Map<string, { blob: Blob; envelope: Envelope }>());
  const [version, setVersion] = useState(0);
  const [width, setWidth] = useState(0);
  const dragging = useRef(false);
  const playable = useMemo(() => segments.filter(item => item.status === "ready" && item.audio), [segments]);

  useEffect(() => {
    let cancelled = false;
    const present = new Set(segments.map(item => item.id));
    for (const id of envelopesRef.current.keys()) if (!present.has(id)) envelopesRef.current.delete(id);
    const load = async () => {
      for (const item of segments) {
        if (item.status !== "ready" || !item.audio) continue;
        if (envelopesRef.current.get(item.id)?.blob === item.audio) continue;
        try {
          const envelope = await getEnvelope(item.audio);
          if (cancelled) return;
          envelopesRef.current.set(item.id, { blob: item.audio, envelope });
          setVersion(value => value + 1);
        } catch {
          if (cancelled) return;
        }
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [segments]);

  useEffect(() => {
    const node = viewportRef.current;
    if (!node) return;
    const resize = () => setWidth(node.clientWidth);
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const measuredDuration = playable.reduce((sum, item) => {
    return sum + (item.durationSeconds ?? envelopesRef.current.get(item.id)?.envelope.durationSeconds ?? 0);
  }, 0);
  const duration = readyDuration || measuredDuration;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width <= 0) return;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const height = 72;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    const context = canvas.getContext("2d");
    if (!context) return;
    context.scale(pixelRatio, pixelRatio);
    context.clearRect(0, 0, width, height);
    const style = getComputedStyle(canvas);
    const played = style.getPropertyValue("--speech-wave-played").trim() || "#356bd8";
    const idle = style.getPropertyValue("--speech-wave-idle").trim() || "#9ca8b7";
    const middle = height / 2;
    const total = duration || measuredDuration;
    const playhead = total > 0 ? Math.min(elapsedSeconds, total) / total * width : 0;
    let offset = 0;
    for (const item of playable) {
      const envelope = envelopesRef.current.get(item.id)?.envelope;
      const seconds = item.durationSeconds ?? envelope?.durationSeconds ?? 0;
      if (!envelope || seconds <= 0 || total <= 0) { offset += seconds; continue; }
      const left = offset / total * width;
      const span = seconds / total * width;
      const pixels = Math.max(1, Math.ceil(span));
      // Leave a visible gap between hairline waveform marks; drawing at every
      // device-independent pixel makes the peaks merge into solid blocks.
      const markStep = 3;
      for (let pixel = 0; pixel < pixels; pixel += markStep) {
        const x = left + pixel;
        const sampleIndex = Math.min(envelope.peaks.length - 1, Math.floor(pixel / pixels * envelope.peaks.length));
        const halfHeight = (envelope.peaks[sampleIndex] ?? 0) * 29;
        if (halfHeight < 0.5) continue;
        context.strokeStyle = x <= playhead ? played : idle;
        context.lineWidth = 1;
        context.lineCap = "butt";
        context.beginPath();
        context.moveTo(x + 0.5, middle - halfHeight);
        context.lineTo(x + 0.5, middle + halfHeight);
        context.stroke();
      }
      offset += seconds;
    }
    if (total > 0) {
      context.strokeStyle = played;
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(playhead, 5);
      context.lineTo(playhead, height - 5);
      context.stroke();
    }
  }, [duration, elapsedSeconds, measuredDuration, playable, version, width]);

  const seek = (clientX: number) => {
    if (!duration || !onSeekToTime || !viewportRef.current) return;
    const rect = viewportRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    onSeekToTime(ratio * duration, isPlaying);
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!duration || !onSeekToTime) return;
    dragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    seek(event.clientX);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) seek(event.clientX);
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) seek(event.clientX);
    dragging.current = false;
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!duration || !onSeekToTime) return;
    const step = event.shiftKey ? 30 : 5;
    if (event.key === "ArrowLeft") onSeekToTime(Math.max(0, elapsedSeconds - step));
    else if (event.key === "ArrowRight") onSeekToTime(Math.min(duration, elapsedSeconds + step));
    else if (event.key === "Home") onSeekToTime(0);
    else if (event.key === "End") onSeekToTime(duration);
    else return;
    event.preventDefault();
  };

  const generating = segments.filter(item => item.status === "generating").length;
  const pending = segments.filter(item => item.status === "pending").length;
  return (
    <div className="tts-waveform-panel">
      <div
        ref={viewportRef}
        className="tts-waveform-seek"
        role="slider"
        tabIndex={duration > 0 ? 0 : -1}
        aria-label="Audio timeline"
        aria-valuemin={0}
        aria-valuemax={duration}
        aria-valuenow={Math.min(elapsedSeconds, duration)}
        aria-valuetext={formatTime(elapsedSeconds) + " of " + formatTime(duration)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      >
        <canvas ref={canvasRef} aria-hidden="true" />
      </div>
      <div className="tts-waveform-times" aria-hidden="true">
        <span>{formatTime(elapsedSeconds)}</span>
        <span>{formatTime(duration)}</span>
      </div>
      {(generating > 0 || pending > 0) && (
        <div className="tts-waveform-status" aria-live="polite">
          {generating > 0 && <span>{generating} generating</span>}
          {pending > 0 && <span>{pending} pending</span>}
        </div>
      )}
    </div>
  );
}
