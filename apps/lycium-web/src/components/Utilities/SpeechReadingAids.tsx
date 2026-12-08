"use client";

import { ChevronDown, ChevronUp, Pause, Play, Square } from "lucide-react";
import { readingLineCount } from "./textToSpeechReaderModel";
import type { ReadingPlayback, SpeechStudioSettings } from "./textToSpeechReaderSettings";

type Props = {
  settings: SpeechStudioSettings;
  updateSettings: (updates: Partial<SpeechStudioSettings>) => void;
  voices: SpeechSynthesisVoice[];
  playback: ReadingPlayback;
  position: number;
  words: string[];
  speedIndex: number;
  rulerLine: number;
  onStartDeviceRead: () => void;
  onPauseDeviceRead: () => void;
  onResumeDeviceRead: () => void;
  onStopDeviceRead: () => void;
  onStartSpeedRead: () => void;
  onPauseSpeedRead: () => void;
  onResumeSpeedRead: () => void;
  onRulerLineChange: (line: number) => void;
};

export default function SpeechReadingAids({
  settings, updateSettings, voices, playback, position, words, speedIndex, rulerLine,
  onStartDeviceRead, onPauseDeviceRead, onResumeDeviceRead, onStopDeviceRead,
  onStartSpeedRead, onPauseSpeedRead, onResumeSpeedRead, onRulerLineChange,
}: Props) {
  const lines = settings.text.split("\n");
  return <details className="tts-reading-aids">
    <summary>Reading aids <span>Device voice, speed reading, and reading ruler</span></summary>
    <div className="tts-aids-grid">
      <section>
        <h3>Device voice reader</h3>
        <p>This browser voice plays directly and cannot create a downloadable audio file.</p>
        <div className="tts-aid-controls">
          <label className="tts-field-label">Device voice<select aria-label="Device speech voice" value={settings.voiceURI} onChange={event => updateSettings({ voiceURI: event.target.value })}><option value="">Browser default</option>{voices.map(voice => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} · {voice.lang}{voice.default ? " · default" : ""}</option>)}</select></label>
          <label className="tts-range-label"><span>Device speech rate <output>{settings.rate.toFixed(1)}×</output></span><input type="range" min="0.6" max="2" step="0.1" value={settings.rate} onChange={event => updateSettings({ rate: Number(event.target.value) })}/></label>
          <div className="tts-aid-buttons">
            <button type="button" onClick={onStartDeviceRead} disabled={!settings.text.trim() || !voices.length}><Play size={14}/>Read with device voice</button>
            {playback === "speaking" ? <button type="button" onClick={onPauseDeviceRead}><Pause size={14}/>Pause</button> : playback === "paused" ? <button type="button" onClick={onResumeDeviceRead}><Play size={14}/>Resume</button> : null}
            {playback !== "idle" && <button type="button" onClick={onStopDeviceRead}><Square size={14}/>Stop</button>}
          </div>
          {playback === "speaking" || playback === "paused" ? <div className="tts-device-follow-along" aria-label="Speech follows the text" aria-live="off"><p>{settings.text.slice(0, position)}<mark>{settings.text.slice(position, position + 90)}</mark>{settings.text.slice(position + 90)}</p></div> : null}
        </div>
      </section>
      <section>
        <h3>Speed reading and focus</h3>
        <label className="tts-range-label"><span>Speed reading <output>{settings.speedWpm} WPM</output></span><input type="range" min="100" max="800" step="25" value={settings.speedWpm} onChange={event => updateSettings({ speedWpm: Number(event.target.value) })}/></label>
        <div className="tts-aid-buttons">
          <button type="button" onClick={onStartSpeedRead} disabled={!words.length}><Play size={14}/>Start speed read</button>
          {playback === "speed-reading" ? <button type="button" onClick={onPauseSpeedRead}><Pause size={14}/>Pause</button> : playback === "speed-paused" ? <button type="button" onClick={onResumeSpeedRead}><Play size={14}/>Resume</button> : null}
          <button type="button" aria-pressed={settings.rulerEnabled} onClick={() => updateSettings({ rulerEnabled: !settings.rulerEnabled })}>Reading ruler {settings.rulerEnabled ? "on" : "off"}</button>
        </div>
        {playback === "speed-reading" || playback === "speed-paused" ? <div className="tts-speed-stage" aria-live="off"><span>{speedIndex + 1} / {words.length}</span><strong>{words[speedIndex] ?? ""}</strong></div> : settings.rulerEnabled && !!settings.text ? <div className="tts-reading-ruler"><div><button type="button" aria-label="Previous line" onClick={() => onRulerLineChange(Math.max(0, rulerLine - 1))} disabled={!rulerLine}><ChevronUp size={16}/></button><span>Line {rulerLine + 1} of {readingLineCount(settings.text)}</span><button type="button" aria-label="Next line" onClick={() => onRulerLineChange(Math.min(lines.length - 1, rulerLine + 1))} disabled={rulerLine >= lines.length - 1}><ChevronDown size={16}/></button></div><article>{lines.map((line, index) => <p key={index} className={index === rulerLine ? "is-focused" : undefined}>{line || " "}</p>)}</article></div> : null}
      </section>
    </div>
  </details>;
}
