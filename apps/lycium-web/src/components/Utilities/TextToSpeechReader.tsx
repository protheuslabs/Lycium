"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AudioLines, Check, ChevronDown, ChevronUp, CircleAlert, Download, LoaderCircle, Pause, Play, RotateCcw, SkipBack, SkipForward, Sparkles, Square, Volume2, X } from "lucide-react";
import {
  SPEECH_MODELS,
  checkSpeechCompatibility,
  generateSpeech,
  getSpeechDiagnostics,
  listSpeechVoices,
  loadSpeechModel,
  subscribeSpeechDiagnostics,
  unloadSpeechModel,
  type SpeechBackend,
  type SpeechDiagnostics,
  type SpeechPrecision,
  type SpeechProgress,
} from "../../runtime/speechService";
import { DEFAULT_TEXT_READER_SETTINGS, estimateSpeechMinutes, normalizeTextReaderSettings, readingLineCount, splitReadingWords, splitSpeechIntoChunks, type SpeechChunk, type TextReaderSettings } from "./textToSpeechReaderModel";
import { assembleWav } from "./textToSpeechAudio";
import "./textToSpeechReader.css";

const STORAGE_KEY = "lycium-tts-settings-v2";
const LEGACY_STORAGE_KEY = "lycium-text-reader-v1";
const DEFAULT_VOICE = "af_bella";
const PREVIEW_TEXT = "A clear voice can make a long passage easier to follow. This is a short sample of the selected speaker.";
const BACKENDS: SpeechBackend[] = ["auto", "webgpu", "wasm"];
const PRECISIONS: SpeechPrecision[] = ["fp32", "fp16", "q8", "q4", "q4f16"];

type Settings = TextReaderSettings & {
  voiceId: string;
  backend: SpeechBackend;
  precision: SpeechPrecision;
  synthesisSpeed: number;
  playbackSpeed: number;
  saveDraft: boolean;
  filename: string;
};
type Segment = SpeechChunk & { status: "pending" | "generating" | "ready" | "error"; audio?: Blob; durationSeconds?: number; error?: string };
type Playback = "idle" | "playing" | "paused" | "speed-reading" | "speed-paused";

const DEFAULT_SETTINGS: Settings = {
  ...DEFAULT_TEXT_READER_SETTINGS,
  text: "",
  voiceId: DEFAULT_VOICE,
  backend: "auto",
  precision: "fp32",
  synthesisSpeed: 1,
  playbackSpeed: 1,
  saveDraft: false,
  filename: "lycium-speech",
};

function readSettings(): Settings {
  try {
    const current = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as Partial<Settings> | null;
    const legacy = current ? null : JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY) || "null") as Partial<TextReaderSettings> | null;
    const raw = (current ?? legacy ?? {}) as Partial<Settings>;
    const reading = normalizeTextReaderSettings(raw);
    const backend = BACKENDS.includes(raw.backend as SpeechBackend) ? raw.backend as SpeechBackend : "auto";
    const storedPrecision = PRECISIONS.includes(raw.precision as SpeechPrecision) ? raw.precision as SpeechPrecision : backend === "wasm" ? "q8" : "fp32";
    const precision = checkSpeechCompatibility(SPEECH_MODELS[0].id, backend, storedPrecision).compatible ? storedPrecision : backend === "wasm" ? "q8" : "fp32";
    const savedDraft = raw.saveDraft === true;
    const voiceId = listSpeechVoices(SPEECH_MODELS[0].id).some(voice => voice.id === raw.voiceId) ? String(raw.voiceId) : DEFAULT_VOICE;
    return {
      ...reading,
      text: savedDraft && typeof raw.text === "string" ? raw.text : "",
      voiceId,
      backend,
      precision,
      synthesisSpeed: typeof raw.synthesisSpeed === "number" && Number.isFinite(raw.synthesisSpeed) ? Math.min(2, Math.max(.5, raw.synthesisSpeed)) : 1,
      playbackSpeed: typeof raw.playbackSpeed === "number" && Number.isFinite(raw.playbackSpeed) ? Math.min(2, Math.max(.5, raw.playbackSpeed)) : 1,
      saveDraft: savedDraft,
      filename: typeof raw.filename === "string" && raw.filename.trim() ? raw.filename : "lycium-speech",
    };
  } catch { return DEFAULT_SETTINGS; }
}

function formatTime(seconds: number) {
  const value = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}

function extensionlessName(value: string) {
  return value.trim().replace(/\.wav$/i, "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").replace(/\s+/g, "-").slice(0, 100) || "lycium-speech";
}

function getEstimatedAudioSeconds(text: string, rate: number) {
  const wordCount = text.trim() ? text.trim().split(/\s+/u).length : 0;
  return wordCount ? (wordCount / (175 * rate)) * 60 : 0;
}

export function TextToSpeechReaderUtility() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState<SpeechProgress | null>(null);
  const [status, setStatus] = useState("");
  const [playback, setPlayback] = useState<Playback>("idle");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [currentDuration, setCurrentDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");
  const [exporting, setExporting] = useState(false);
  const [diagnostics, setDiagnostics] = useState<SpeechDiagnostics>(() => getSpeechDiagnostics());
  const [readingVoices, setReadingVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [position, setPosition] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(0);
  const [rulerLine, setRulerLine] = useState(0);
  const [readingPlayback, setReadingPlayback] = useState<"idle" | "speaking" | "paused" | "speed-reading" | "speed-paused">("idle");
  const speechRef = useRef<SpeechSynthesisUtterance | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const generationController = useRef<AbortController | null>(null);
  const previewController = useRef<AbortController | null>(null);
  const generationJob = useRef(0);
  const previewUrlRef = useRef("");
  const audioUrlRef = useRef("");
  const previewAudioRef = useRef<HTMLAudioElement>(null);
  const expectedSeek = useRef<number | null>(null);
  const waitForNext = useRef(false);
  const preservePlaybackOnSourceChange = useRef(false);
  const activeGenerationIndex = useRef(-1);

  const model = SPEECH_MODELS[0];
  const voices = useMemo(() => listSpeechVoices(model.id), [model.id]);
  const selectedVoice = voices.find(voice => voice.id === settings.voiceId) ?? voices[0];
  const wordsForSpeed = useMemo(() => splitReadingWords(settings.text), [settings.text]);
  const words = useMemo(() => settings.text.trim().split(/\s+/u).filter(Boolean).length, [settings.text]);
  const characters = settings.text.length;
  const estimatedSeconds = getEstimatedAudioSeconds(settings.text, settings.synthesisSpeed);
  const readyDuration = useMemo(() => {
    let seconds = 0;
    for (const segment of segments) {
      if (segment.status !== "ready" || !segment.durationSeconds) break;
      seconds += segment.durationSeconds;
    }
    return seconds;
  }, [segments]);
  const elapsedDuration = useMemo(() => {
    let total = 0;
    for (let index = 0; index < Math.min(currentIndex, segments.length); index += 1) total += segments[index].durationSeconds ?? 0;
    return total + currentTime;
  }, [currentIndex, currentTime, segments]);
  const readyCount = segments.filter(segment => segment.status === "ready").length;
  const failedCount = segments.filter(segment => segment.status === "error").length;
  const allReady = segments.length > 0 && readyCount === segments.length;
  const currentSegment = segments[currentIndex];
  const supportedPrecisions = PRECISIONS.filter(precision => checkSpeechCompatibility(model.id, settings.backend, precision).compatible);

  useEffect(() => {
    setSettings(readSettings());
    setLoaded(true);
    const available = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
    if (available) {
      const update = () => setReadingVoices(window.speechSynthesis.getVoices());
      update();
      window.speechSynthesis.addEventListener("voiceschanged", update);
      return () => {
        window.speechSynthesis.cancel();
        window.speechSynthesis.removeEventListener("voiceschanged", update);
      };
    }
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...settings, text: settings.saveDraft ? settings.text : "" }));
    } catch { setStatus("Browser storage is full. Your draft is still available until you leave this page."); }
  }, [loaded, settings]);

  useEffect(() => subscribeSpeechDiagnostics(setDiagnostics), []);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
    audio.playbackRate = settings.playbackSpeed;
  }, [settings.playbackSpeed, volume]);

  useEffect(() => () => {
    generationController.current?.abort();
    previewController.current?.abort();
    window.speechSynthesis?.cancel();
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  useEffect(() => {
    if (!currentSegment?.audio) {
      const audio = audioRef.current;
      if (audio) { audio.pause(); audio.removeAttribute("src"); audio.load(); }
      return;
    }
    const url = URL.createObjectURL(currentSegment.audio);
    audioUrlRef.current = url;
    const audio = audioRef.current;
    if (audio) {
      audio.src = url;
      audio.load();
    }
    return () => {
      if (audioUrlRef.current === url) audioUrlRef.current = "";
      URL.revokeObjectURL(url);
    };
  }, [currentSegment?.audio]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || playback !== "playing" || !currentSegment?.audio) return;
    if (expectedSeek.current !== null && audio.readyState >= HTMLMediaElement.HAVE_METADATA) {
      audio.currentTime = Math.min(expectedSeek.current, audio.duration || expectedSeek.current);
      expectedSeek.current = null;
    }
    void audio.play().catch(error => {
      setPlayback("paused");
      setStatus(`Audio could not start: ${error instanceof Error ? error.message : "browser playback failed"}`);
    });
  }, [currentSegment?.audio, playback]);

  useEffect(() => {
    if (!waitForNext.current || isGenerating) return;
    const next = segments[currentIndex + 1];
    if (next?.status === "ready") {
      waitForNext.current = false;
      preservePlaybackOnSourceChange.current = true;
      setCurrentIndex(index => index + 1);
      setStatus("Continuing playback with the next generated segment.");
    } else if (next?.status === "error") {
      waitForNext.current = false;
      setPlayback("paused");
      setStatus("Playback paused at the failed segment. Retry that segment to continue.");
    } else if (!next) {
      waitForNext.current = false;
      setPlayback("idle");
      setStatus("Speech generation and playback are complete.");
    }
  }, [currentIndex, isGenerating, segments]);

  useEffect(() => {
    if (readingPlayback !== "speed-reading") return;
    const interval = window.setInterval(() => setSpeedIndex(index => {
      if (index + 1 >= wordsForSpeed.length) { setReadingPlayback("idle"); return index; }
      return index + 1;
    }), 60_000 / settings.speedWpm);
    return () => window.clearInterval(interval);
  }, [readingPlayback, settings.speedWpm, wordsForSpeed.length]);

  const updateSettings = useCallback((updates: Partial<Settings>) => setSettings(current => ({ ...current, ...updates })), []);

  const cancelGeneration = useCallback(() => {
    generationJob.current += 1;
    generationController.current?.abort();
    generationController.current = null;
    setIsGenerating(false);
    setSegments(current => current.map(segment => segment.status === "generating" ? { ...segment, status: "pending" } : segment));
    setProgress(null);
    setStatus("Generation canceled. Completed audio is kept.");
  }, []);

  const stopAudio = useCallback(() => {
    setPlayback("idle");
    waitForNext.current = false;
    if (audioRef.current) { audioRef.current.pause(); audioRef.current.currentTime = 0; }
    setCurrentTime(0);
  }, []);

  const updateText = (text: string) => {
    if (generationController.current) cancelGeneration();
    stopAudio();
    window.speechSynthesis?.cancel();
    setReadingPlayback("idle");
    setSegments([]);
    setSettings(current => ({ ...current, text }));
    setStatus("");
  };

  const clearGeneratedForSettingChange = () => {
    stopAudio();
    setSegments([]);
    setCurrentIndex(0);
    setCurrentDuration(0);
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewAudioRef.current?.pause();
    previewAudioRef.current?.removeAttribute("src");
    previewUrlRef.current = "";
    setPreviewUrl("");
    setStatus("Speech settings changed. Generate the passage again to create a matching audio file.");
  };

  const generateDocument = async () => {
    const text = settings.text.trim();
    if (!text) { setStatus("Paste or type text to generate speech."); return; }
    if (isGenerating) return;
    const chunks = splitSpeechIntoChunks(text);
    const chunkKey = (chunk: SpeechChunk) => `${chunk.id}\u0000${chunk.text}`;
    const existing = new Map(segments.map(segment => [chunkKey(segment), segment]));
    const nextSegments = chunks.map(chunk => {
      const prior = existing.get(chunkKey(chunk));
      return prior?.status === "ready" ? prior : { ...chunk, status: "pending" as const };
    });
    setSegments(nextSegments);
    const job = ++generationJob.current;
    const controller = new AbortController();
    generationController.current = controller;
    activeGenerationIndex.current = nextSegments.findIndex(segment => segment.status !== "ready");
    setIsGenerating(true);
    setStatus("Loading the local speech model…");
    setProgress({ phase: "loading-model" });
    try {
      await loadSpeechModel(model.id, {
        backend: settings.backend,
        precision: settings.precision,
        signal: controller.signal,
        onProgress: value => { if (generationJob.current === job) { setProgress(value); setStatus(value.phase === "loading-model" ? "Downloading speech model files…" : value.phase === "initializing-model" ? "Initializing the speech model…" : "Speech model is ready."); } },
      });
      for (let index = 0; index < chunks.length; index += 1) {
        if (controller.signal.aborted || generationJob.current !== job) return;
        if (nextSegments[index].status === "ready") continue;
        activeGenerationIndex.current = index;
        setSegments(current => current.map((segment, position) => position === index ? { ...segment, status: "generating", error: undefined } : segment));
        setStatus(`Generating segment ${index + 1} of ${chunks.length}…`);
        const generated = await generateSpeech(chunks[index].text, {
          modelId: model.id,
          voiceId: settings.voiceId,
          backend: settings.backend,
          precision: settings.precision,
          speed: settings.synthesisSpeed,
          signal: controller.signal,
          priority: 0,
          onProgress: value => { if (generationJob.current === job && value.phase === "generating") setStatus(`Generating segment ${index + 1} of ${chunks.length}…`); },
        });
        if (controller.signal.aborted || generationJob.current !== job) return;
        nextSegments[index] = { ...chunks[index], status: "ready", audio: generated.audio, durationSeconds: generated.durationSeconds };
        setSegments([...nextSegments]);
      }
      if (generationJob.current === job) setStatus("All speech segments are ready. Listen or download the WAV file.");
    } catch (error) {
      if (controller.signal.aborted || generationJob.current !== job) return;
      const reason = error instanceof Error ? error.message : "Unknown speech generation error.";
      setSegments(current => current.map((segment, index) => index === activeGenerationIndex.current ? { ...segment, status: "error", error: reason } : segment));
      setStatus(`Speech generation stopped: ${reason}`);
    } finally {
      if (generationJob.current === job) {
        generationController.current = null;
        setIsGenerating(false);
        activeGenerationIndex.current = -1;
        setProgress(null);
      }
    }
  };

  const previewSelectedVoice = async () => {
    if (previewBusy || isGenerating) return;
    previewController.current?.abort();
    const controller = new AbortController();
    previewController.current = controller;
    setPreviewBusy(true);
    setStatus(`Preparing ${selectedVoice?.name ?? "voice"} preview…`);
    try {
      const segment = await generateSpeech(PREVIEW_TEXT, { modelId: model.id, voiceId: settings.voiceId, backend: settings.backend, precision: settings.precision, speed: settings.synthesisSpeed, signal: controller.signal, useCache: true });
      if (controller.signal.aborted) return;
      const nextUrl = URL.createObjectURL(segment.audio);
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = nextUrl;
      setPreviewUrl(nextUrl);
      const previewAudio = previewAudioRef.current;
      if (previewAudio) {
        previewAudio.src = nextUrl;
        void previewAudio.play().catch(() => setStatus("Voice preview is ready. Press play below to listen."));
      }
      setStatus(`Preview ready · ${selectedVoice?.name} · ${formatTime(segment.durationSeconds)}`);
    } catch (error) {
      if (!controller.signal.aborted) setStatus(`Voice preview failed: ${error instanceof Error ? error.message : "unknown error"}`);
    } finally {
      if (previewController.current === controller) previewController.current = null;
      setPreviewBusy(false);
    }
  };

  const playGenerated = () => {
    const readyAt = segments[currentIndex]?.status === "ready" ? currentIndex : segments.findIndex(segment => segment.status === "ready");
    if (readyAt < 0) { setStatus("Generate at least one speech segment before playback."); return; }
    if (readyAt !== currentIndex) setCurrentIndex(readyAt);
    waitForNext.current = false;
    setPlayback("playing");
    setStatus(isGenerating ? "Playing completed audio while the next segments generate." : "Playing generated speech.");
  };

  const seekToTime = (requested: number, resume = playback === "playing") => {
    if (readyDuration <= 0) return;
    let target = Math.max(0, Math.min(readyDuration, requested));
    let index = 0;
    while (index < segments.length - 1) {
      const duration = segments[index].durationSeconds ?? 0;
      if (segments[index].status !== "ready" || target < duration) break;
      target -= duration;
      index += 1;
    }
    if (segments[index]?.status !== "ready") return;
    if (index === currentIndex) {
      expectedSeek.current = null;
      if (audioRef.current) audioRef.current.currentTime = target;
    } else {
      expectedSeek.current = target;
      preservePlaybackOnSourceChange.current = true;
      setCurrentIndex(index);
    }
    setCurrentTime(target);
    if (resume) setPlayback("playing");
    else { setPlayback("paused"); audioRef.current?.pause(); }
  };

  const onSegmentEnded = () => {
    const next = segments[currentIndex + 1];
    if (next?.status === "ready") {
      preservePlaybackOnSourceChange.current = true;
      setCurrentIndex(index => index + 1);
      setPlayback("playing");
    } else if (isGenerating) {
      waitForNext.current = true;
      setStatus("Buffering the next segment while it generates…");
    } else if (next?.status === "error") {
      setPlayback("paused");
      setStatus("Playback paused at a failed segment. Retry generation to continue.");
    } else {
      setPlayback("idle");
      setStatus("Speech playback complete.");
    }
  };

  const downloadWav = async () => {
    if (!allReady || exporting) return;
    setExporting(true);
    setStatus("Assembling the complete WAV file…");
    try {
      const wav = await assembleWav(segments.map(segment => segment.audio!));
      const url = URL.createObjectURL(wav);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${extensionlessName(settings.filename)}.wav`;
      anchor.click();
      URL.revokeObjectURL(url);
      setStatus(`Downloaded ${anchor.download} · ${formatTime(segments.reduce((sum, segment) => sum + (segment.durationSeconds ?? 0), 0))}`);
    } catch (error) { setStatus(`WAV export failed: ${error instanceof Error ? error.message : "unknown error"}`); }
    finally { setExporting(false); }
  };

  const startReadingAloud = () => {
    if (!("speechSynthesis" in window) || !settings.text.trim()) { setStatus("Device speech playback is unavailable or there is no text to read."); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(settings.text);
    utterance.rate = settings.rate;
    utterance.voice = readingVoices.find(voice => voice.voiceURI === settings.voiceURI) ?? null;
    utterance.onboundary = event => { if (Number.isFinite(event.charIndex)) setPosition(Math.min(settings.text.length, event.charIndex + ("charLength" in event && Number.isFinite(event.charLength) ? event.charLength : 1))); };
    utterance.onend = () => setReadingPlayback("idle");
    utterance.onerror = event => { if (event.error !== "canceled" && event.error !== "interrupted") { setReadingPlayback("idle"); setStatus("Device speech playback failed. Try another voice or browser."); } };
    speechRef.current = utterance;
    setPosition(0);
    setReadingPlayback("speaking");
    window.speechSynthesis.speak(utterance);
  };

  const startSpeedRead = () => { if (!wordsForSpeed.length) return; setSpeedIndex(0); setReadingPlayback("speed-reading"); };
  const lines = settings.text.split("\n");
  const currentProgress = currentDuration > 0 ? elapsedDuration : 0;
  const generationRtf = diagnostics.lastRealTimeFactor;
  const remainingSeconds = estimatedSeconds > 0 ? Math.max(0, estimatedSeconds - readyDuration) : 0;
  const estimatedRemainingGeneration = generationRtf !== null && remainingSeconds > 0 ? remainingSeconds * generationRtf : null;
  const compatibility = checkSpeechCompatibility(model.id, settings.backend, settings.precision);

  return <div className="tts-app" aria-busy={!loaded || isGenerating}>
    <section className="tts-workspace" aria-label="Neural text-to-speech studio">
      <header className="tts-heading">
        <div className="tts-title-lockup"><span className="tts-mark"><AudioLines size={22} aria-hidden="true"/></span><div><p className="tts-eyebrow">LOCAL SPEECH STUDIO</p><h2>Text to speech</h2></div></div>
        <span className="tts-local-badge"><span/> Runs on your device</span>
      </header>
      <p className="tts-intro">Turn your writing into natural speech. Your text and audio stay in this browser.</p>

      <div className="tts-layout">
        <section className="tts-main-column" aria-label="Text and audio">
          <div className="tts-panel tts-editor-panel">
            <div className="tts-panel-heading"><div><h3>Your text</h3><p>Paste or write a passage to begin.</p></div><button type="button" className="tts-quiet-button" onClick={() => updateText("")} disabled={!settings.text && !segments.length}><X size={15} aria-hidden="true"/>Clear</button></div>
            <label className="tts-sr-only" htmlFor="tts-text">Text to turn into speech</label>
            <textarea id="tts-text" className="tts-textarea" value={settings.text} onChange={event => updateText(event.target.value)} placeholder="Paste or type an article, chapter, or study passage…" spellCheck aria-describedby="tts-text-count" />
            <div className="tts-editor-footer"><span id="tts-text-count">{words.toLocaleString()} words <span aria-hidden="true">·</span> {characters.toLocaleString()} characters</span><span>About {estimateSpeechMinutes(settings.text, settings.synthesisSpeed)} min of speech</span></div>
          </div>

          <div className="tts-panel tts-audio-panel">
            <div className="tts-panel-heading"><div><h3>Generated audio</h3><p>{allReady ? "Ready to listen or download." : segments.length ? `${readyCount} of ${segments.length} segments ready${isGenerating ? " · more are generating" : ""}.` : "Generated segments will appear here."}</p></div><span className="tts-format-pill">WAV · local</span></div>
            {segments.length > 0 ? <div className="tts-segment-map" aria-label="Speech generation progress">
              {segments.map((segment, index) => <button key={segment.id} type="button" className={`tts-segment tts-segment-${segment.status}${index === currentIndex ? " is-current" : ""}`} style={{ flexGrow: Math.max(1, segment.text.length) }} onClick={() => { if (segment.status === "ready") { const before = segments.slice(0, index).reduce((sum, item) => sum + (item.durationSeconds ?? 0), 0); seekToTime(before, playback === "playing"); } }} disabled={segment.status !== "ready"} aria-label={`Segment ${index + 1}: ${segment.status === "ready" ? "generated, play from here" : segment.status}`} title={`Segment ${index + 1} · ${segment.status}`}><span>{segment.status === "ready" ? <Check size={12} aria-hidden="true"/> : segment.status === "generating" ? <LoaderCircle size={12} className="tts-spin" aria-hidden="true"/> : segment.status === "error" ? <CircleAlert size={12} aria-hidden="true"/> : index + 1}</span></button>)}
            </div> : <div className="tts-empty-audio"><AudioLines size={22} aria-hidden="true"/><span>Your audio will appear here after generation.</span></div>}

            <audio ref={audioRef} preload="metadata" onLoadedMetadata={event => {
              const audio = event.currentTarget;
              const knownDuration = currentSegment?.durationSeconds ?? 0;
              setCurrentDuration(Number.isFinite(audio.duration) ? audio.duration : knownDuration);
              if (expectedSeek.current !== null) { audio.currentTime = Math.min(expectedSeek.current, audio.duration || expectedSeek.current); expectedSeek.current = null; }
              if (preservePlaybackOnSourceChange.current && playback === "playing") { preservePlaybackOnSourceChange.current = false; void audio.play().catch(() => setPlayback("paused")); }
            }} onTimeUpdate={event => setCurrentTime(event.currentTarget.currentTime)} onDurationChange={event => setCurrentDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : currentSegment?.durationSeconds ?? 0)} onPlay={() => setPlayback("playing")} onPause={() => { if (preservePlaybackOnSourceChange.current) { preservePlaybackOnSourceChange.current = false; return; } if (playback === "playing" && !waitForNext.current) setPlayback("paused"); }} onEnded={onSegmentEnded} className="tts-hidden-audio" />

            <div className="tts-timeline">
              <input aria-label="Seek through generated speech" type="range" min={0} max={Math.max(readyDuration, .1)} step={.1} value={Math.min(currentProgress, readyDuration)} onChange={event => seekToTime(Number(event.target.value))} disabled={!readyDuration} />
              <div className="tts-time-row"><span>{formatTime(currentProgress)}</span><span>{allReady ? formatTime(readyDuration) : `${formatTime(readyDuration)} generated · ${formatTime(Math.max(0, estimatedSeconds - readyDuration))} estimated remaining`}</span></div>
            </div>
            <div className="tts-player-controls">
              <div className="tts-player-transport"><button type="button" onClick={() => seekToTime(0, playback === "playing")} disabled={!readyDuration} aria-label="Restart"><RotateCcw size={16}/></button><button type="button" onClick={() => seekToTime(currentProgress - 10)} disabled={!readyDuration} aria-label="Back 10 seconds"><SkipBack size={17}/><small>10</small></button><button type="button" className="tts-play-button" onClick={() => playback === "playing" ? (audioRef.current?.pause(), setPlayback("paused")) : playGenerated()} disabled={!readyCount} aria-label={playback === "playing" ? "Pause speech" : "Play speech"}>{playback === "playing" ? <Pause size={19} fill="currentColor"/> : <Play size={19} fill="currentColor"/>}</button><button type="button" onClick={() => seekToTime(currentProgress + 10)} disabled={!readyDuration} aria-label="Forward 10 seconds"><SkipForward size={17}/><small>10</small></button></div>
              <label className="tts-volume-control"><Volume2 size={16} aria-hidden="true"/><span className="tts-sr-only">Volume</span><input type="range" min={0} max={1} step={.05} value={volume} onChange={event => setVolume(Number(event.target.value))}/></label>
            </div>
            <div className="tts-playback-settings"><label>Playback speed<select aria-label="Audio playback speed" value={settings.playbackSpeed} onChange={event => updateSettings({ playbackSpeed: Number(event.target.value) })}>{[.75, 1, 1.25, 1.5, 1.75, 2].map(speed => <option key={speed} value={speed}>{speed}×</option>)}</select></label><label>Output filename<input aria-label="Output filename" value={settings.filename} onChange={event => updateSettings({ filename: event.target.value })} onBlur={() => updateSettings({ filename: extensionlessName(settings.filename) })}/></label><button type="button" className="tts-download-button" onClick={() => void downloadWav()} disabled={!allReady || exporting}>{exporting ? <LoaderCircle size={16} className="tts-spin"/> : <Download size={16}/>}Download WAV</button></div>
          </div>
        </section>

        <aside className="tts-side-column" aria-label="Speech settings">
          <section className="tts-panel tts-model-panel"><div className="tts-panel-heading"><div><h3>Speech model</h3><p>Neural voice generation on this device.</p></div><Sparkles size={17} aria-hidden="true"/></div>
            <label className="tts-field-label">Model<select aria-label="Speech model" value={model.id} disabled>{SPEECH_MODELS.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <div className="tts-model-note"><span>{voices.length} English voices</span><span>≈{Math.round(model.estimatedDownloadBytes / 1_000_000)} MB estimated</span></div>
            <label className="tts-field-label">Voice<select aria-label="Neural voice" value={settings.voiceId} disabled={isGenerating || previewBusy} onChange={event => { clearGeneratedForSettingChange(); updateSettings({ voiceId: event.target.value }); }}>{voices.map(voice => <option key={voice.id} value={voice.id}>{voice.name} · {voice.accent}</option>)}</select></label>
              <div className="tts-voice-details"><span>{selectedVoice?.accent} · {selectedVoice?.gender === "female" ? "Feminine voice" : "Masculine voice"}</span><button type="button" className="tts-secondary-button" onClick={() => { void previewSelectedVoice(); }} disabled={previewBusy || isGenerating}>{previewBusy ? <LoaderCircle className="tts-spin" size={14}/> : <Play size={14}/>}Preview</button></div>
            {previewUrl && <div className="tts-preview-player"><audio ref={previewAudioRef} className="tts-preview-audio" controls preload="none" src={previewUrl} aria-label={`${selectedVoice?.name} voice preview`}/></div>}
            <label className="tts-range-label"><span>Synthesis speed <output>{settings.synthesisSpeed.toFixed(2)}×</output></span><input type="range" min="0.5" max="2" step="0.05" value={settings.synthesisSpeed} disabled={isGenerating || previewBusy} onChange={event => { clearGeneratedForSettingChange(); updateSettings({ synthesisSpeed: Number(event.target.value) }); }}/><small>Changes how the voice is generated. Playback speed can be adjusted separately.</small></label>
            <details className="tts-advanced"><summary>Advanced model settings</summary><div className="tts-advanced-fields"><label className="tts-field-label">Inference backend<select aria-label="Inference backend" value={settings.backend} disabled={isGenerating || previewBusy} onChange={event => { const backend = event.target.value as SpeechBackend; const supported = PRECISIONS.filter(value => checkSpeechCompatibility(model.id, backend, value).compatible); clearGeneratedForSettingChange(); updateSettings({ backend, precision: supported.includes(settings.precision) ? settings.precision : backend === "wasm" ? "q8" : "fp32" }); }}>{BACKENDS.map(backend => <option key={backend} value={backend}>{backend === "auto" ? "Automatic (WebGPU for real time)" : backend === "webgpu" ? "WebGPU" : "WASM · slower"}</option>)}</select></label><label className="tts-field-label">Precision<select aria-label="Inference precision" value={settings.precision} disabled={isGenerating || previewBusy} onChange={event => { clearGeneratedForSettingChange(); updateSettings({ precision: event.target.value as SpeechPrecision }); }}>{supportedPrecisions.map(precision => <option key={precision} value={precision}>{precision.toUpperCase()}</option>)}</select></label></div><p>{settings.backend === "wasm" ? "WASM can work without WebGPU, but may generate slower than playback." : "Automatic mode requires a usable WebGPU adapter and reports errors rather than switching to a different voice path."}</p></details>
          </section>

          <section className="tts-panel tts-generate-panel"><div className="tts-panel-heading"><div><h3>Generate</h3><p>Speech is created locally, segment by segment.</p></div></div>
            <div className="tts-generation-summary"><span>{segments.length ? `${readyCount}/${segments.length} segments` : `${words.toLocaleString()} words`}</span><span>{isGenerating && estimatedRemainingGeneration !== null ? `~${formatTime(estimatedRemainingGeneration)} left` : `~${formatTime(estimatedSeconds)} audio`}</span></div>
            {progress && <div className="tts-loading-status" aria-live="polite"><LoaderCircle size={15} className="tts-spin"/><span>{progress.phase === "loading-model" ? `Downloading model${progress.progress === undefined ? "…" : ` · ${Math.round(progress.progress)}%`}` : progress.phase === "initializing-model" ? "Initializing model…" : progress.phase === "queued" ? `Waiting in queue${progress.queueDepth ? ` · ${progress.queueDepth} jobs` : ""}` : progress.phase === "generating" ? "Generating speech…" : "Model ready"}</span>{typeof progress.progress === "number" && <progress max={100} value={progress.progress} aria-label="Model download progress"/>}</div>}
            <div className="tts-generate-actions">{isGenerating ? <button type="button" className="tts-primary-button" onClick={cancelGeneration}><Square size={16}/>Cancel generation</button> : <button type="button" className="tts-primary-button" onClick={() => void generateDocument()} disabled={!settings.text.trim() || !compatibility.compatible || allReady}>{failedCount > 0 ? <RotateCcw size={16}/> : allReady ? <Check size={16}/> : <Sparkles size={16}/>}{failedCount > 0 ? "Retry generation" : allReady ? "Speech generated" : readyCount ? "Continue generation" : "Generate speech"}</button>}{readyCount > 0 && !isGenerating && !previewBusy && <button type="button" className="tts-icon-button" aria-label="Unload model to free memory" title="Unload model to free memory" onClick={() => { stopAudio(); unloadSpeechModel(model.id); setStatus("Speech model unloaded to free device memory. Generated audio is kept."); }}><Square size={15}/></button>}</div>
            {failedCount > 0 && <p className="tts-error-note"><CircleAlert size={15}/>{segments.find(segment => segment.status === "error")?.error ?? "A segment could not be generated."}</p>}
            <label className="tts-private-toggle"><input type="checkbox" checked={settings.saveDraft} onChange={event => updateSettings({ saveDraft: event.target.checked })}/><span><strong>Save this draft on this device</strong><small>Off by default. Saved text remains in this browser until you clear it.</small></span></label>
          </section>
          <div className="tts-privacy-note"><span className="tts-privacy-dot"/><span>No account · no generation quota · text stays on your device</span></div>
        </aside>
      </div>

      <details className="tts-reading-aids">
        <summary>Reading aids <span>Device voice, speed reading, and reading ruler</span></summary>
        <div className="tts-aids-grid">
          <section>
            <h3>Device voice reader</h3>
            <p>This browser voice plays directly and cannot create a downloadable audio file.</p>
            <div className="tts-aid-controls">
              <label className="tts-field-label">Device voice<select aria-label="Device speech voice" value={settings.voiceURI} onChange={event => updateSettings({ voiceURI: event.target.value })}><option value="">Browser default</option>{readingVoices.map(voice => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} · {voice.lang}{voice.default ? " · default" : ""}</option>)}</select></label>
              <label className="tts-range-label"><span>Device speech rate <output>{settings.rate.toFixed(1)}×</output></span><input type="range" min="0.6" max="2" step="0.1" value={settings.rate} onChange={event => updateSettings({ rate: Number(event.target.value) })}/></label>
              <div className="tts-aid-buttons">
                <button type="button" onClick={startReadingAloud} disabled={!settings.text.trim() || !readingVoices.length}><Play size={14}/>Read with device voice</button>
                {readingPlayback === "speaking" ? <button type="button" onClick={() => { window.speechSynthesis.pause(); setReadingPlayback("paused"); }}><Pause size={14}/>Pause</button> : readingPlayback === "paused" ? <button type="button" onClick={() => { window.speechSynthesis.resume(); setReadingPlayback("speaking"); }}><Play size={14}/>Resume</button> : null}
                {readingPlayback !== "idle" && <button type="button" onClick={() => { window.speechSynthesis.cancel(); setReadingPlayback("idle"); }}><Square size={14}/>Stop</button>}
              </div>
              {readingPlayback === "speaking" || readingPlayback === "paused" ? <div className="tts-device-follow-along" aria-label="Speech follows the text" aria-live="off"><p>{settings.text.slice(0, position)}<mark>{settings.text.slice(position, position + 90)}</mark>{settings.text.slice(position + 90)}</p></div> : null}
            </div>
          </section>
          <section>
            <h3>Speed reading and focus</h3>
            <label className="tts-range-label"><span>Speed reading <output>{settings.speedWpm} WPM</output></span><input type="range" min="100" max="800" step="25" value={settings.speedWpm} onChange={event => updateSettings({ speedWpm: Number(event.target.value) })}/></label>
            <div className="tts-aid-buttons">
              <button type="button" onClick={startSpeedRead} disabled={!wordsForSpeed.length}><Play size={14}/>Start speed read</button>
              {readingPlayback === "speed-reading" ? <button type="button" onClick={() => setReadingPlayback("speed-paused")}><Pause size={14}/>Pause</button> : readingPlayback === "speed-paused" ? <button type="button" onClick={() => setReadingPlayback("speed-reading")}><Play size={14}/>Resume</button> : null}
              <button type="button" aria-pressed={settings.rulerEnabled} onClick={() => updateSettings({ rulerEnabled: !settings.rulerEnabled })}>Reading ruler {settings.rulerEnabled ? "on" : "off"}</button>
            </div>
            {readingPlayback === "speed-reading" || readingPlayback === "speed-paused" ? <div className="tts-speed-stage" aria-live="off"><span>{speedIndex + 1} / {wordsForSpeed.length}</span><strong>{wordsForSpeed[speedIndex] ?? ""}</strong></div> : settings.rulerEnabled && !!settings.text ? <div className="tts-reading-ruler"><div><button type="button" aria-label="Previous line" onClick={() => setRulerLine(line => Math.max(0, line - 1))} disabled={!rulerLine}><ChevronUp size={16}/></button><span>Line {rulerLine + 1} of {readingLineCount(settings.text)}</span><button type="button" aria-label="Next line" onClick={() => setRulerLine(line => Math.min(lines.length - 1, line + 1))} disabled={rulerLine >= lines.length - 1}><ChevronDown size={16}/></button></div><article>{lines.map((line, index) => <p key={index} className={index === rulerLine ? "is-focused" : undefined}>{line || " "}</p>)}</article></div> : null}
          </section>
        </div>
      </details>

      {playback !== "idle" && currentSegment && <div className="tts-live-caption" aria-live="off"><BookOpenIcon/><p>{currentSegment.text}</p></div>}
      <p className="tts-status" role="status" aria-live="polite">{status || (isGenerating ? `Generating ${readyCount} of ${segments.length} segments…` : failedCount ? "Generation paused after an error; completed audio is preserved." : allReady ? "Audio ready for playback and WAV export." : "Ready when you are.")}</p>
      {process.env.NODE_ENV === "development" && <details className="tts-diagnostics"><summary>Speech runtime diagnostics</summary><dl><dt>Backend / precision</dt><dd>{diagnostics.backend} · {diagnostics.precision}</dd><dt>Model load</dt><dd>{diagnostics.modelLoadMs === null ? "—" : `${(diagnostics.modelLoadMs / 1000).toFixed(2)} s`}</dd><dt>Last generation / RTF</dt><dd>{diagnostics.lastGenerationMs === null ? "—" : `${(diagnostics.lastGenerationMs / 1000).toFixed(2)} s`} / {diagnostics.lastRealTimeFactor?.toFixed(3) ?? "—"}</dd><dt>Queue / cache hits</dt><dd>{diagnostics.queueDepth} / {diagnostics.cacheHits}</dd><dt>Audio duration / segments</dt><dd>{diagnostics.totalAudioSeconds.toFixed(1)} s / {diagnostics.generatedSegments}</dd><dt>Fallback reason</dt><dd>{diagnostics.fallbackReason ?? "None"}</dd></dl></details>}
    </section>
  </div>;
}

function BookOpenIcon() { return <AudioLines size={17} aria-hidden="true"/>; }
