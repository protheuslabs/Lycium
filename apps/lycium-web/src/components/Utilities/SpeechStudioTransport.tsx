"use client";

import { useEffect, useRef, useState, type MutableRefObject, type RefObject } from "react";
import { AudioLines, Check, CircleAlert, Download, LoaderCircle, Pause, Play, RotateCcw, SkipBack, SkipForward, Volume2 } from "lucide-react";
import { MP3_QUALITY_OPTIONS, type Mp3QualityKbps } from "./textToSpeechAudio";
import { extensionlessSpeechFilename, formatSpeechTime, type SpeechExportFormat, type SpeechStudioSettings } from "./textToSpeechReaderSettings";
import type { FlatSpeechSegment } from "./textToSpeechSections";

type Playback = "idle" | "playing" | "paused" | "speed-reading" | "speed-paused";

type Props = {
  audioRef: RefObject<HTMLAudioElement | null>;
  expectedSeek: MutableRefObject<number | null>;
  preservePlaybackOnSourceChange: MutableRefObject<boolean>;
  waitForNext: MutableRefObject<boolean>;
  segments: readonly FlatSpeechSegment[];
  currentIndex: number;
  currentSegment?: FlatSpeechSegment;
  playback: Playback;
  isGenerating: boolean;
  readyCount: number;
  allReady: boolean;
  currentProgress: number;
  readyDuration: number;
  estimatedSeconds: number;
  volume: number;
  exporting: boolean;
  settings: SpeechStudioSettings;
  onSetCurrentDuration: (seconds: number) => void;
  onSetCurrentTime: (seconds: number) => void;
  onSetPlayback: (next: Playback) => void;
  onSegmentEnded: () => void;
  onSeekToTime: (seconds: number, resume?: boolean) => void;
  waveform?: import("react").ReactNode;
  onPlayGenerated: () => void;
  onPausePlayback: () => void;
  onVolumeChange: (next: number) => void;
  onUpdateSettings: (updates: Partial<SpeechStudioSettings>) => void;
  onExportAudio: () => void;
};

export default function SpeechStudioTransport({
  audioRef,
  expectedSeek,
  preservePlaybackOnSourceChange,
  waitForNext,
  segments,
  currentIndex,
  currentSegment,
  playback,
  isGenerating,
  readyCount,
  allReady,
  currentProgress,
  readyDuration,
  estimatedSeconds,
  volume,
  exporting,
  settings,
  onSetCurrentDuration,
  onSetCurrentTime,
  onSetPlayback,
  onSegmentEnded,
  onSeekToTime,
  waveform,
  onPlayGenerated,
  onPausePlayback,
  onVolumeChange,
  onUpdateSettings,
  onExportAudio,
}: Props) {
  const [exportOpen, setExportOpen] = useState(false);
  const exportDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = exportDialogRef.current;
    if (!dialog) return;
    if (exportOpen && !dialog.open) dialog.showModal();
    if (!exportOpen && dialog.open) dialog.close();
  }, [exportOpen]);

  return (
    <section className="tts-panel tts-transport-dock tts-audio-player-shell" aria-label="Audio player and export">
      {waveform}
      <audio
        ref={audioRef}
        preload="metadata"
        onLoadedMetadata={event => {
          const audio = event.currentTarget;
          const knownDuration = currentSegment?.durationSeconds ?? 0;
          onSetCurrentDuration(Number.isFinite(audio.duration) ? audio.duration : knownDuration);
          if (expectedSeek.current !== null) {
            audio.currentTime = Math.min(expectedSeek.current, audio.duration || expectedSeek.current);
            expectedSeek.current = null;
          }
          if (preservePlaybackOnSourceChange.current && playback === "playing") {
            preservePlaybackOnSourceChange.current = false;
            void audio.play().catch(() => onSetPlayback("paused"));
          }
        }}
        onTimeUpdate={event => onSetCurrentTime(event.currentTarget.currentTime)}
        onDurationChange={event =>
          onSetCurrentDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : currentSegment?.durationSeconds ?? 0)
        }
        onPlay={() => onSetPlayback("playing")}
        onPause={() => {
          if (preservePlaybackOnSourceChange.current) {
            preservePlaybackOnSourceChange.current = false;
            return;
          }
          if (playback === "playing" && !waitForNext.current) onSetPlayback("paused");
        }}
        onEnded={onSegmentEnded}
        className="tts-hidden-audio"
      />

      {playback !== "idle" && currentSegment && (
        <div className="tts-live-caption" aria-live="off">
          <AudioLines size={15} aria-hidden="true" />
          <p>{currentSegment.text}</p>
        </div>
      )}

      {segments.length > 0 && (
        <div className="tts-segment-map" aria-label="Speech generation progress">
          {segments.map((segment, index) => (
            <button
              key={segment.id}
              type="button"
              className={`tts-segment tts-segment-${segment.status}${index === currentIndex ? " is-current" : ""}`}
              style={{ flexGrow: Math.max(1, segment.text.length) }}
              onClick={() => {
                if (segment.status === "ready") {
                  const before = segments.slice(0, index).reduce((sum, item) => sum + (item.durationSeconds ?? 0), 0);
                  onSeekToTime(before, playback === "playing");
                }
              }}
              disabled={segment.status !== "ready"}
              aria-label={`Segment ${index + 1}: ${segment.status === "ready" ? "generated, play from here" : segment.status}`}
              title={`Section ${segment.sectionIndex + 1} · Segment ${index + 1} · ${segment.status}`}
            >
              <span>
                {segment.status === "ready" ? (
                  <Check size={10} aria-hidden="true" />
                ) : segment.status === "generating" ? (
                  <LoaderCircle size={10} className="tts-spin" aria-hidden="true" />
                ) : segment.status === "error" ? (
                  <CircleAlert size={10} aria-hidden="true" />
                ) : (
                  index + 1
                )}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="tts-transport-main">
        <div className="tts-player-transport">
          <button type="button" onClick={() => onSeekToTime(0, playback === "playing")} disabled={!readyDuration} aria-label="Restart">
            <RotateCcw size={15} />
          </button>
          <button type="button" onClick={() => onSeekToTime(currentProgress - 10)} disabled={!readyDuration} aria-label="Back 10 seconds">
            <SkipBack size={16} />
            <small>10</small>
          </button>
          <button
            type="button"
            className="tts-play-button"
            onClick={() => (playback === "playing" ? onPausePlayback() : onPlayGenerated())}
            disabled={!readyCount}
            aria-label={playback === "playing" ? "Pause speech" : "Play speech"}
          >
            {playback === "playing" ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
          </button>
          <button type="button" onClick={() => onSeekToTime(currentProgress + 10)} disabled={!readyDuration} aria-label="Forward 10 seconds">
            <SkipForward size={16} />
            <small>10</small>
          </button>
        </div>

        <div className="tts-timeline">
          <input
            aria-label="Seek through generated speech"
            type="range"
            min={0}
            max={Math.max(readyDuration, 0.1)}
            step={0.1}
            value={Math.min(currentProgress, readyDuration)}
            onChange={event => onSeekToTime(Number(event.target.value))}
            className="tts-transport-position-range"
            disabled={!readyDuration}
          />
          <div className="tts-time-row">
            <span>{formatSpeechTime(currentProgress)}</span>
            <span>
              {allReady
                ? formatSpeechTime(readyDuration)
                : segments.length
                  ? `${readyCount}/${segments.length} segs · ${formatSpeechTime(readyDuration)} generated${isGenerating ? ` · ~${formatSpeechTime(Math.max(0, estimatedSeconds - readyDuration))} left` : ""}`
                  : "Generate speech to listen or export"}
            </span>
          </div>
        </div>

        <div className="tts-transport-secondary">
          <label className="tts-volume-control">
            <Volume2 size={15} aria-hidden="true" />
            <span className="tts-sr-only">Volume</span>
            <input type="range" min={0} max={1} step={0.05} value={volume} onChange={event => onVolumeChange(Number(event.target.value))} />
          </label>
          <label className="tts-compact-field">
            <span>Speed</span>
            <select
              aria-label="Audio playback speed"
              value={settings.playbackSpeed}
              onChange={event => onUpdateSettings({ playbackSpeed: Number(event.target.value) })}
            >
              {[0.75, 1, 1.25, 1.5, 1.75, 2].map(speed => (
                <option key={speed} value={speed}>{speed}×</option>
              ))}
            </select>
          </label>
          <button type="button" className="tts-download-button" onClick={() => setExportOpen(true)} disabled={!allReady || exporting}>
            <Download size={15} />
            Export audio
          </button>
        </div>
      </div>

      <dialog
        ref={exportDialogRef}
        className="tts-export-dialog"
        aria-labelledby="tts-export-title"
        onCancel={() => setExportOpen(false)}
        onClick={event => { if (event.target === event.currentTarget) setExportOpen(false); }}
      >
        <form method="dialog" onSubmit={event => event.preventDefault()}>
          <header className="tts-export-dialog-head">
            <div><span>FINISH</span><h2 id="tts-export-title">Export audio</h2></div>
            <button type="button" className="tts-export-close" aria-label="Close export settings" onClick={() => setExportOpen(false)}>×</button>
          </header>
          <label className="tts-export-field">
            <span>File name</span>
            <input
              aria-label="Output filename"
              value={settings.filename}
              onChange={event => onUpdateSettings({ filename: event.target.value })}
              onBlur={() => onUpdateSettings({ filename: extensionlessSpeechFilename(settings.filename) })}
            />
          </label>
          <div className="tts-export-options">
            <label className="tts-export-field">
              <span>Format</span>
              <select aria-label="Export audio format" value={settings.exportFormat} onChange={event => onUpdateSettings({ exportFormat: event.target.value as SpeechExportFormat })}>
                <option value="wav">WAV · uncompressed</option>
                <option value="mp3">MP3 · compact</option>
              </select>
            </label>
            {settings.exportFormat === "mp3" && <label className="tts-export-field">
              <span>Quality</span>
              <select aria-label="MP3 bitrate quality" value={settings.mp3Bitrate} onChange={event => onUpdateSettings({ mp3Bitrate: Number(event.target.value) as Mp3QualityKbps })}>
                {MP3_QUALITY_OPTIONS.map(option => <option key={option.kbps} value={option.kbps}>{option.label}</option>)}
              </select>
            </label>}
          </div>
          <p className="tts-export-note">Your audio is assembled on this device. Your script is not uploaded.</p>
          <footer className="tts-export-dialog-actions">
            <button type="button" className="tts-export-cancel" onClick={() => setExportOpen(false)}>Cancel</button>
            <button type="button" className="tts-download-button" onClick={() => { onExportAudio(); setExportOpen(false); }} disabled={!allReady || exporting}>
              {exporting ? <LoaderCircle size={15} className="tts-spin" /> : <Download size={15} />}
              Download {settings.exportFormat.toUpperCase()}
            </button>
          </footer>
        </form>
      </dialog>
    </section>
  );
}
