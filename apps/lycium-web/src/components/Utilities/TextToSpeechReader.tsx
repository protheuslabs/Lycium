"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AudioLines, PanelRightOpen, X } from "lucide-react";
import { getKleinBenchmarkMetrics } from "../../runtime/speechService";
import { estimateSpeechMinutes, splitReadingWords } from "./textToSpeechReaderModel";
import type { ReadingPlayback } from "./textToSpeechReaderSettings";
import { sectionStartDurationSeconds } from "./textToSpeechSections";
import { useSpeechStudioSession } from "./useSpeechStudioSession";
import SpeechReadingAids from "./SpeechReadingAids";
import SpeechSectionList from "./SpeechSectionList";
import SpeechStudioSidebar from "./SpeechStudioSidebar";
import SpeechStudioTransport from "./SpeechStudioTransport";
import SpeechWaveform from "../Tools/SpeechWaveform";
import "./textToSpeechReader.css";

export function TextToSpeechReaderUtility() {
  const session = useSpeechStudioSession();
  const { settings, sections, segments, selectedIdSet, diagnostics } = session;
  const [readingVoices, setReadingVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [position, setPosition] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(0);
  const [rulerLine, setRulerLine] = useState(0);
  const [readingPlayback, setReadingPlayback] = useState<ReadingPlayback>("idle");
  const speechRef = useRef<SpeechSynthesisUtterance | null>(null);

  const wordsForSpeed = useMemo(() => splitReadingWords(settings.text), [settings.text]);
  const words = useMemo(() => settings.text.trim().split(/\s+/u).filter(Boolean).length, [settings.text]);
  const characters = settings.text.length;

  useEffect(() => {
    const available = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
    if (!available) return;
    const update = () => setReadingVoices(window.speechSynthesis.getVoices());
    update();
    window.speechSynthesis.addEventListener("voiceschanged", update);
    return () => {
      window.speechSynthesis.cancel();
      window.speechSynthesis.removeEventListener("voiceschanged", update);
    };
  }, []);

  useEffect(() => {
    if (readingPlayback !== "speed-reading") return;
    const interval = window.setInterval(() => {
      setSpeedIndex(index => {
        if (index + 1 >= wordsForSpeed.length) { setReadingPlayback("idle"); return index; }
        return index + 1;
      });
    }, 60_000 / settings.speedWpm);
    return () => window.clearInterval(interval);
  }, [readingPlayback, settings.speedWpm, wordsForSpeed.length]);

  const handleTextChange = (text: string) => {
    window.speechSynthesis?.cancel();
    setReadingPlayback("idle");
    session.updateScriptText(text);
  };

  const startReadingAloud = () => {
    if (!("speechSynthesis" in window) || !settings.text.trim()) {
      session.setStatus("Device speech playback is unavailable or there is no text to read.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(settings.text);
    utterance.rate = settings.rate;
    utterance.voice = readingVoices.find(voice => voice.voiceURI === settings.voiceURI) ?? null;
    utterance.onboundary = event => {
      if (Number.isFinite(event.charIndex)) {
        setPosition(Math.min(settings.text.length, event.charIndex + ("charLength" in event && Number.isFinite(event.charLength) ? event.charLength : 1)));
      }
    };
    utterance.onend = () => setReadingPlayback("idle");
    utterance.onerror = event => {
      if (event.error !== "canceled" && event.error !== "interrupted") {
        setReadingPlayback("idle");
        session.setStatus("Device speech playback failed. Try another voice or browser.");
      }
    };
    speechRef.current = utterance;
    setPosition(0);
    setReadingPlayback("speaking");
    window.speechSynthesis.speak(utterance);
  };

  const currentProgress = session.currentDuration > 0 ? session.elapsedDuration : 0;
  const remainingSeconds = session.estimatedSeconds > 0 ? Math.max(0, session.estimatedSeconds - session.readyDuration) : 0;
  const estimatedRemainingGeneration =
    diagnostics.lastRealTimeFactor !== null && remainingSeconds > 0 ? remainingSeconds * diagnostics.lastRealTimeFactor : null;
  const firstFailedError = segments.find(segment => segment.status === "error")?.error;

  return (
    <div className="tts-app" aria-busy={!session.loaded || session.isGenerating}>
      <section className="tts-workspace" aria-label="Neural text-to-speech studio">
        <header className="tts-heading">
          <div className="tts-title-lockup">
            <span className="tts-mark"><AudioLines size={22} aria-hidden="true" /></span>
            <div><p className="tts-eyebrow">LOCAL SPEECH STUDIO</p><h2>Speech Studio</h2></div>
          </div>
          <div className="tts-header-actions">
            <span className="tts-local-badge"><span /> Runs on your device</span>
            {!settings.sidebarOpen && (
              <button
                type="button"
                className="tts-secondary-button"
                aria-expanded="false"
                aria-controls="tts-studio-sidebar"
                onClick={() => session.updateSettings({ sidebarOpen: true })}
              >
                <PanelRightOpen size={15} aria-hidden="true" />
                Voice &amp; settings
              </button>
            )}
          </div>
        </header>
        <div className="tts-document-heading"><h2>Untitled script</h2><span className="tts-local-badge"><span /> Private, on-device speech synthesis</span></div>

        <div className={`tts-layout${settings.sidebarOpen ? "" : " is-sidebar-collapsed"}`}>
          <section className="tts-main-column" aria-label="Script editor workspace">
            <div className="tts-panel tts-editor-panel">
              <div className="tts-panel-heading">
                <div><h3>Script</h3><p>Write or paste the text you want to hear.</p></div>
                <button type="button" className="tts-quiet-button" onClick={() => handleTextChange("")} disabled={!settings.text && !sections.length}>
                  <X size={15} aria-hidden="true" />Clear
                </button>
              </div>
              <label className="tts-sr-only" htmlFor="tts-text">Text to turn into speech</label>
              <textarea
                id="tts-text"
                className="tts-textarea"
                value={settings.text}
                onChange={event => handleTextChange(event.target.value)}
                placeholder="Paste or write paragraphs separated by blank lines to manage section-level synthesis…"
                spellCheck
                aria-describedby="tts-text-count"
              />
              <div className="tts-editor-footer">
                <span id="tts-text-count">{words.toLocaleString()} words <span aria-hidden="true">·</span> {characters.toLocaleString()} characters</span>
                <span>About {estimateSpeechMinutes(settings.text, settings.synthesisSpeed)} min of speech</span>
              </div>
            </div>

            <details className="tts-section-navigation">
              <summary>Sections and regeneration <span>{sections.length} sections · {session.readyCount} ready</span></summary>
              <SpeechSectionList
              sections={sections}
              selectedIds={selectedIdSet}
              activeSectionIndex={session.currentSegment?.sectionIndex ?? -1}
              isGenerating={session.isGenerating}
              canGenerate={Boolean(settings.text.trim()) && session.compatibility.compatible}
              onToggleSelect={id => session.setSelectedSectionIds(current => (current.includes(id) ? current.filter(item => item !== id) : [...current, id]))}
              onSelectModifiedAndPending={() => session.setSelectedSectionIds(sections.filter(s => s.status !== "generated").map(s => s.id))}
              onClearSelection={() => session.setSelectedSectionIds([])}
              onRegenerateSelected={() => void session.runGeneration(sections.flatMap((s, idx) => (selectedIdSet.has(s.id) ? [idx] : [])))}
              onRegenerateSection={idx => void session.runGeneration([idx])}
              onPlaySection={idx => session.seekToTime(sectionStartDurationSeconds(sections, idx), true)}
              />
            </details>
          </section>

          {settings.sidebarOpen && (
            <SpeechStudioSidebar
              model={session.model}
              voices={session.voices}
              selectedVoice={session.selectedVoice}
              settings={settings}
              isGenerating={session.isGenerating}
              previewBusy={session.previewBusy}
              previewUrl={session.previewUrl}
              previewAudioRef={session.previewAudioRef}
              progress={session.progress}
              readyCount={session.readyCount}
              segmentCount={segments.length}
              failedCount={session.failedCount}
              firstError={firstFailedError}
              allReady={session.allReady}
              words={words}
              estimatedSeconds={session.estimatedSeconds}
              estimatedRemainingGeneration={estimatedRemainingGeneration}
              compatible={session.compatibility.compatible}
              supportedPrecisions={session.supportedPrecisions}
              onCloseSidebar={() => session.updateSettings({ sidebarOpen: false })}
              onSettingInvalidateChange={session.applySettingInvalidation}
              onUpdateSettings={session.updateSettings}
              onPreviewVoice={() => void session.previewSelectedVoice()}
              onReadAloud={() => {
                session.playGenerated();
                if (!session.allReady) void session.runGeneration();
              }}
              onGeneratePending={() => void session.runGeneration()}
              onCancelGeneration={session.cancelGeneration}
              onModelUnloaded={() => { session.stopAudio(); session.setStatus("Speech model unloaded to free device memory. Generated audio is kept."); }}
            />
          )}
        </div>

        <SpeechReadingAids
          settings={settings}
          updateSettings={session.updateSettings}
          voices={readingVoices}
          playback={readingPlayback}
          position={position}
          words={wordsForSpeed}
          speedIndex={speedIndex}
          rulerLine={rulerLine}
          onStartDeviceRead={startReadingAloud}
          onPauseDeviceRead={() => { window.speechSynthesis.pause(); setReadingPlayback("paused"); }}
          onResumeDeviceRead={() => { window.speechSynthesis.resume(); setReadingPlayback("speaking"); }}
          onStopDeviceRead={() => { window.speechSynthesis.cancel(); setReadingPlayback("idle"); }}
          onStartSpeedRead={() => { if (wordsForSpeed.length) { setSpeedIndex(0); setReadingPlayback("speed-reading"); } }}
          onPauseSpeedRead={() => setReadingPlayback("speed-paused")}
          onResumeSpeedRead={() => setReadingPlayback("speed-reading")}
          onRulerLineChange={setRulerLine}
        />

        <p className="tts-status" role="status" aria-live="polite">
          {session.status || (session.isGenerating ? `Generating ${session.readyCount} of ${segments.length} segments…` : session.failedCount ? "Generation paused after an error; completed sections stay ready." : session.allReady ? "Audio ready for playback and export." : "Ready when you are.")}
        </p>

        <SpeechWaveform segments={segments} elapsedSeconds={currentProgress} />
        <SpeechStudioTransport
          audioRef={session.audioRef}
          expectedSeek={session.expectedSeek}
          preservePlaybackOnSourceChange={session.preservePlaybackOnSourceChange}
          waitForNext={session.waitForNext}
          segments={segments}
          currentIndex={session.currentIndex}
          currentSegment={session.currentSegment}
          playback={session.playback}
          isGenerating={session.isGenerating}
          readyCount={session.readyCount}
          allReady={session.allReady}
          currentProgress={currentProgress}
          readyDuration={session.readyDuration}
          estimatedSeconds={session.estimatedSeconds}
          volume={session.volume}
          exporting={session.exporting}
          settings={settings}
          onSetCurrentDuration={session.setCurrentDuration}
          onSetCurrentTime={session.setCurrentTime}
          onSetPlayback={session.setPlayback}
          onSegmentEnded={session.onSegmentEnded}
          onSeekToTime={session.seekToTime}
          onPlayGenerated={session.playGenerated}
          onPausePlayback={() => { session.audioRef.current?.pause(); session.setPlayback("paused"); }}
          onVolumeChange={session.setVolume}
          onUpdateSettings={session.updateSettings}
          onExportAudio={() => void session.exportAudio()}
        />

        {process.env.NODE_ENV === "development" && (
          <details className="tts-diagnostics">
            <summary>Speech runtime diagnostics</summary>
            <dl>
              <dt>Backend / precision</dt><dd>{diagnostics.backend} · {diagnostics.precision}</dd>
              <dt>Model load</dt><dd>{diagnostics.modelLoadMs === null ? "—" : `${(diagnostics.modelLoadMs / 1000).toFixed(2)} s`}</dd>
              <dt>Last generation / RTF</dt><dd>{diagnostics.lastGenerationMs === null ? "—" : `${(diagnostics.lastGenerationMs / 1000).toFixed(2)} s`} / {diagnostics.lastRealTimeFactor?.toFixed(3) ?? "—"}</dd>
              <dt>Queue / cache hits</dt><dd>{diagnostics.queueDepth} / {diagnostics.cacheHits}</dd>
              <dt>Audio duration / segments</dt><dd>{diagnostics.totalAudioSeconds.toFixed(1)} s / {diagnostics.generatedSegments}</dd>
              <dt>Fallback reason</dt><dd>{diagnostics.fallbackReason ?? "None"}</dd>
              {session.model.provider === "klein-onnx" && (() => {
                const klein = getKleinBenchmarkMetrics();
                return (
                  <>
                    <dt>Klein init / first audio</dt><dd>{klein.modelLoadMs ?? "—"} ms / {klein.firstAudioMs ?? "—"} ms</dd>
                    <dt>Klein RTF / assets</dt><dd>{klein.lastRealTimeFactor?.toFixed(3) ?? "—"} / {klein.totalAssetBytes ? `${(klein.totalAssetBytes / 1_000_000).toFixed(2)} MB` : "—"}</dd>
                    <dt>JS Heap (Chrome)</dt><dd>{klein.usedJsHeapBytes ? `${(klein.usedJsHeapBytes / 1_048_576).toFixed(1)} MB` : "Unavailable"}</dd>
                  </>
                );
              })()}
            </dl>
          </details>
        )}
      </section>
    </div>
  );
}
