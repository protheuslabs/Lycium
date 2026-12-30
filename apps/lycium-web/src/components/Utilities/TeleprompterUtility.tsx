"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FlipHorizontal2, Maximize2, Pause, Play, RotateCcw } from "lucide-react";
import "./studentUtilities.css";
import "./teleprompterRefinements.css";

const SAMPLE_SCRIPT = `Welcome to your presentation.
Speak clearly, maintain a steady pace, and pause briefly between key ideas.

Use the speed slider or Up/Down arrows to adjust scrolling speed, and press Space to play or pause at any time.`;

export function TeleprompterUtility() {
  const [script, setScript] = useState(SAMPLE_SCRIPT);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(40); // px per second
  const [fontSize, setFontSize] = useState(28);
  const [mirrored, setMirrored] = useState(false);
  const [fullscreenError, setFullscreenError] = useState("");
  const stageRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);

  const togglePlayback = useCallback(() => {
    if (playing) { setPlaying(false); return; }
    const scroller = scrollerRef.current;
    if (!script.trim() || !scroller) return;
    if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2) scroller.scrollTop = 0;
    setPlaying(true);
  }, [playing, script]);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let rafId = 0;
    let remainder = 0;
    const step = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      if (scrollerRef.current) {
        const scroller = scrollerRef.current;
        remainder += speed * Math.min(dt, 0.1);
        const pixels = Math.floor(remainder);
        remainder -= pixels;
        scroller.scrollTop += pixels;
        if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2) { setPlaying(false); return; }
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [playing, speed]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(target.tagName) || ["button", "link"].includes(target.getAttribute("role") ?? ""))) return;
      if (event.code === "Space" && !event.repeat) {
        event.preventDefault();
        togglePlayback();
      } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        setSpeed(current => Math.max(10, Math.min(140, current + (event.key === "ArrowUp" ? 5 : -5))));
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [togglePlayback]);

  return (
    <div className="utility-chemistry">
      <div className="utility-row-actions" style={{ flexWrap: "wrap" }}>
        <button type="button" className="utility-primary-button" disabled={!script.trim()} onClick={togglePlayback}>
          {playing ? <><Pause size={14} /> Pause</> : <><Play size={14} fill="currentColor" /> Start</>}
        </button>
        <button type="button" className="utility-chip" onClick={() => { setPlaying(false); if (scrollerRef.current) scrollerRef.current.scrollTop = 0; }}>
          <RotateCcw size={13} /> Reset
        </button>
        <button type="button" className="utility-chip" aria-pressed={mirrored} onClick={() => setMirrored((m) => !m)}>
          <FlipHorizontal2 size={13} /> Mirror
        </button>
        <button type="button" className="utility-chip" onClick={() => { setFullscreenError(""); const stage = stageRef.current; if (!stage?.requestFullscreen) { setFullscreenError("Fullscreen is unavailable in this browser."); return; } void stage.requestFullscreen().catch(() => setFullscreenError("Could not enter fullscreen.")); }}>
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

      {fullscreenError && <small role="status">{fullscreenError}</small>}
      <div ref={stageRef} className="teleprompter-stage">
        <div
          ref={scrollerRef}
          className="teleprompter-scroll-area"
          style={{ fontSize: `${fontSize}px`, transform: mirrored ? "scaleX(-1)" : undefined }}
        >
          {script}
        </div>
        <div className="teleprompter-reading-guide" aria-hidden="true" />
        <div className="teleprompter-fullscreen-controls">
          <button type="button" className="utility-chip" disabled={!script.trim()} onClick={togglePlayback}>{playing ? "Pause" : "Start"}</button>
          <button type="button" className="utility-chip" onClick={() => setSpeed(s => Math.max(10, s - 5))}>Slower</button>
          <output aria-live="polite">{speed} px/s</output>
          <button type="button" className="utility-chip" onClick={() => setSpeed(s => Math.min(140, s + 5))}>Faster</button>
          <button type="button" className="utility-chip" onClick={() => void document.exitFullscreen?.().catch(() => {})}>Exit fullscreen</button>
        </div>
      </div>

      <small className="teleprompter-keyboard-hint">Space: play/pause · ↑/↓: adjust speed · keyboard controls pause while you edit text</small>

      <label className="utility-chem-field">
        <span>Script</span>
        <textarea rows={4} value={script} onChange={(e) => { setPlaying(false); setScript(e.target.value); if (scrollerRef.current) scrollerRef.current.scrollTop = 0; }} />
      </label>
    </div>
  );
}
