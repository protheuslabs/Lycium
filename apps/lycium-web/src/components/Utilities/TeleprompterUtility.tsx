"use client";

import { useEffect, useRef, useState } from "react";
import { FlipHorizontal2, Maximize2, Pause, Play, RotateCcw } from "lucide-react";
import "./studentUtilities.css";

const SAMPLE_SCRIPT = `Welcome to your presentation.
Speak clearly, maintain a steady pace, and pause briefly between key ideas.

Use the speed slider or Up/Down arrows to adjust scrolling speed, and press Space to play or pause at any time.`;

export function TeleprompterUtility() {
  const [script, setScript] = useState(SAMPLE_SCRIPT);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(40); // px per second
  const [fontSize, setFontSize] = useState(28);
  const [mirrored, setMirrored] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let rafId = 0;
    const step = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      if (scrollerRef.current) {
        scrollerRef.current.scrollTop += speed * dt;
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [playing, speed]);

  return (
    <div className="utility-chemistry">
      <div className="utility-row-actions" style={{ flexWrap: "wrap" }}>
        <button type="button" className="utility-primary-button" onClick={() => setPlaying((p) => !p)}>
          {playing ? <><Pause size={14} /> Pause</> : <><Play size={14} fill="currentColor" /> Start</>}
        </button>
        <button type="button" className="utility-chip" onClick={() => { setPlaying(false); if (scrollerRef.current) scrollerRef.current.scrollTop = 0; }}>
          <RotateCcw size={13} /> Reset
        </button>
        <button type="button" className="utility-chip" aria-pressed={mirrored} onClick={() => setMirrored((m) => !m)}>
          <FlipHorizontal2 size={13} /> Mirror
        </button>
        <button type="button" className="utility-chip" onClick={() => void stageRef.current?.requestFullscreen?.()}>
          <Maximize2 size={13} /> Fullscreen
        </button>
      </div>

      <div className="utility-subgrid">
        <label className="utility-chem-field">
          <span>Scroll speed ({speed} px/s)</span>
          <input type="range" min={10} max={140} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} />
        </label>
        <label className="utility-chem-field">
          <span>Text size ({fontSize} px)</span>
          <input type="range" min={18} max={56} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} />
        </label>
      </div>

      <div
        ref={stageRef}
        style={{
          background: "#090d14",
          color: "#f8fafc",
          borderRadius: 10,
          border: "1px solid var(--lycium-color-border)",
          overflow: "hidden",
        }}
      >
        <div
          ref={scrollerRef}
          style={{
            height: 240,
            overflowY: "auto",
            padding: "2rem 1.5rem",
            fontSize: `${fontSize}px`,
            lineHeight: 1.5,
            whiteSpace: "pre-wrap",
            transform: mirrored ? "scaleX(-1)" : undefined,
          }}
        >
          {script}
        </div>
      </div>

      <label className="utility-chem-field">
        <span>Script</span>
        <textarea rows={4} value={script} onChange={(e) => setScript(e.target.value)} />
      </label>
    </div>
  );
}
