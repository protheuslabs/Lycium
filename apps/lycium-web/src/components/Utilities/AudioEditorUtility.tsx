"use client";

import React, { useRef, useState } from "react";

export function AudioEditorUtility() {
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [duration, setDuration] = useState(0);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const audioRef = useRef<HTMLAudioElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const url = URL.createObjectURL(file);
    setAudioUrl(url);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
        <label className="mb-2 block text-sm font-medium">Upload an audio file (MP3, WAV, OGG, M4A)</label>
        <input type="file" accept="audio/*" onChange={handleFile} className="text-sm" />
      </div>

      {audioUrl && (
        <div className="space-y-4 rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="text-sm font-semibold">{fileName}</div>
          <audio
            ref={audioRef}
            controls
            src={audioUrl}
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration;
              setDuration(d);
              setTrimStart(0);
              setTrimEnd(Number(d.toFixed(1)));
            }}
            onTimeUpdate={(e) => {
              if (trimEnd > 0 && e.currentTarget.currentTime >= trimEnd) {
                e.currentTarget.pause();
                e.currentTarget.currentTime = trimStart;
              }
            }}
            className="w-full"
          />

          <div className="grid gap-4 sm:grid-cols-3 text-xs">
            <label>
              <span className="block text-neutral-500">Trim Start (s): {trimStart}s</span>
              <input type="range" min={0} max={duration || 10} step={0.1} value={trimStart} onChange={(e) => setTrimStart(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <label>
              <span className="block text-neutral-500">Trim End (s): {trimEnd}s</span>
              <input type="range" min={0} max={duration || 10} step={0.1} value={trimEnd} onChange={(e) => setTrimEnd(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <label>
              <span className="block text-neutral-500">Speed: {playbackRate}x</span>
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.1}
                value={playbackRate}
                onChange={(e) => {
                  const r = Number(e.target.value);
                  setPlaybackRate(r);
                  if (audioRef.current) audioRef.current.playbackRate = r;
                }}
                className="mt-1 w-full"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
