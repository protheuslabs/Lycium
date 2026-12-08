"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from "react";
import { LoaderCircle, Pause, Play } from "lucide-react";
import {
  browserKokoroNarrationSource,
  getNarrationDiagnostics,
  recordNarrationBoundaryWait,
  recordNarrationPrefetchUsed,
  recordNarrationSeekAborts,
  subscribeNarrationDiagnostics,
  updateNarrationBufferDiagnostics,
  type NarratedSegment,
  type NarrationDiagnostics,
} from "../../runtime/browserKokoroNarration";
import {
  BASE_NARRATION_BUFFER_SECONDS,
  INITIAL_NARRATION_BUFFER_SECONDS,
  getNarrationRealTimeFactor,
  getTargetBufferedAudioSeconds,
} from "../../runtime/lectureNarrationBuffer";
import "./lectureNarration.css";

type Props = {
  slideId: string;
  script: string;
  upcomingSegments?: string[];
  hasNext: boolean;
  onNext: () => void;
  onSentenceChange?: (sentenceIndex: number) => void;
  sentenceStarts?: number[];
  onProgress?: (fraction: number) => void;
  onWordRangeChange?: (range: { start: number; end: number } | null) => void;
  suspended?: boolean;
  rate: number;
  volume: number;
  renderControls: (controls: { play: ReactNode; time: ReactNode }) => ReactNode;
};

export type LecturePlaybackHandle = { togglePlayback: () => boolean; restart: () => void; seekSentence: (index: number) => void };

export const LECTURE_PLAYBACK_RATES = [0.75, 1, 1.25, 1.5] as const;
function formatTime(seconds: number) {
  const value = Math.max(0, Math.floor(seconds));
  return Math.floor(value / 60) + ":" + String(value % 60).padStart(2, "0");
}
function milliseconds(value: number | null) {
  return value === null ? "—" : value >= 1000 ? (value / 1000).toFixed(2) + " s" : Math.round(value) + " ms";
}

const LectureNarrationControls = forwardRef<LecturePlaybackHandle, Props>(function LectureNarrationControls({
  slideId, script, upcomingSegments = [], hasNext, onNext, onSentenceChange, sentenceStarts, onProgress, onWordRangeChange,
  suspended = false, rate, volume, renderControls,
}: Props, ref) {
  const [supported, setSupported] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [audioUrl, setAudioUrl] = useState("");
  const [audioTime, setAudioTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [activeSentence, setActiveSentence] = useState(0);
  const [message, setMessage] = useState("");
  const [fatalError, setFatalError] = useState("");
  const [loadProgress, setLoadProgress] = useState<number | null>(null);
  const [diagnostics, setDiagnostics] = useState<NarrationDiagnostics>(() => getNarrationDiagnostics());
  const [deviceVoice, setDeviceVoice] = useState(false);
  const [audioPreparationMs, setAudioPreparationMs] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const objectUrlRef = useRef("");
  const audioPreparationStarted = useRef(0);
  const playbackActive = useRef(false);
  const requestSequence = useRef(0);
  const generationControllers = useRef(new Map<string, AbortController>());
  const segments = useRef(new Map<string, NarratedSegment>());
  const segmentPromises = useRef(new Map<string, Promise<NarratedSegment>>());
  const utteranceId = useRef(0);
  const suspensionActive = useRef(false);
  const resumeAfterSuspension = useRef(false);
  const playbackRate = useRef(rate);
  const previousSlideId = useRef(slideId);
  const lastGeneration = useRef<{ generationMs: number; durationSeconds: number } | null>(null);
  const initialBufferPending = useRef(false);
  const kokoroHasPlayed = useRef(false);
  const boundaryWaitStartedAt = useRef(0);
  const boundaryWaitIsSlide = useRef(false);
  const prefetchedText = useRef(new Set<string>());
  const crossSlidePrefetchedText = useRef(new Set<string>());

  const sentenceOffsets = useMemo(() => {
    if (sentenceStarts?.length) return sentenceStarts;
    if (!script) return [];
    if (typeof Intl.Segmenter === "function") return Array.from(
      new Intl.Segmenter(undefined, { granularity: "sentence" }).segment(script), part => part.index,
    );
    return [0, ...Array.from(script.matchAll(/[.!?]\s+/g), match => match.index + match[0].length)]
      .filter(offset => offset < script.length);
  }, [script, sentenceStarts]);

  const sentenceText = useCallback((index: number) => script.slice(
    sentenceOffsets[index] ?? 0,
    sentenceOffsets[index + 1] ?? script.length,
  ).trim(), [script, sentenceOffsets]);

  const cancelSpeech = useCallback(() => {
    utteranceId.current += 1;
    window.speechSynthesis?.cancel();
  }, []);

  const speakFrom = useCallback((startIndex: number) => {
    if (!("speechSynthesis" in window) || !script) return false;
    cancelSpeech();
    const token = utteranceId.current;
    const startOffset = sentenceOffsets[startIndex] ?? 0;
    const utterance = new SpeechSynthesisUtterance(script.slice(startOffset));
    utterance.rate = rate;
    utterance.volume = volume;
    utterance.lang = document.documentElement.lang || "en-US";
    utterance.onboundary = event => {
      if (token !== utteranceId.current || !Number.isFinite(event.charIndex)) return;
      const character = startOffset + event.charIndex;
      const index = sentenceOffsets.reduce((current, offset, i) => offset <= character ? i : current, 0);
      setActiveSentence(index);
      onSentenceChange?.(index);
      onProgress?.((index + 0.5) / Math.max(1, sentenceOffsets.length));
      if (event.name === "word" && Number.isFinite(event.charLength) && event.charLength > 0) {
        onWordRangeChange?.({ start: character, end: Math.min(script.length, character + event.charLength) });
      }
    };
    utterance.onend = () => {
      if (token !== utteranceId.current || !playbackActive.current) return;
      if (hasNext) onNext();
      else {
        playbackActive.current = false;
        setPlaying(false);
        window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: false } }));
      }
    };
    utterance.onerror = event => {
      if (token !== utteranceId.current || event.error === "canceled" || event.error === "interrupted") return;
      playbackActive.current = false;
      setPlaying(false);
      setMessage("The selected device voice could not start. Retry or continue reading the script.");
      window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: false } }));
    };
    window.speechSynthesis.resume();
    window.speechSynthesis.speak(utterance);
    return true;
  }, [cancelSpeech, hasNext, onNext, onProgress, onSentenceChange, onWordRangeChange, rate, script, sentenceOffsets, volume]);

  const getSegment = useCallback((text: string, priority: number, progress = false) => {
    const key = text.trim();
    const cached = segments.current.get(key);
    if (cached) return Promise.resolve(cached);
    const existing = segmentPromises.current.get(key);
    if (existing) return existing;
    const controller = new AbortController();
    generationControllers.current.set(key, controller);
    const operation = browserKokoroNarrationSource.generate(key, {
      signal: controller.signal,
      priority,
      onProgress: progress ? state => {
        if (state.phase === "loading-model") {
          setBuffering(true);
          setMessage("Loading Kokoro locally" + (state.progress === undefined ? "…" : " · " + Math.round(state.progress) + "%"));
          setLoadProgress(typeof state.progress === "number" ? state.progress : null);
        } else if (state.phase === "initializing-model") {
          setMessage("Preparing " + (state.device ?? "local") + " voice…");
        } else if (state.phase === "queued") {
          setMessage("Kokoro narration is queued. Playback will wait for its audio.");
        } else if (state.phase === "generating") {
          setMessage("Generating the next narration segment…");
        }
      } : undefined,
    }).then(segment => {
      segments.current.set(key, segment);
      lastGeneration.current = { generationMs: segment.generationMs, durationSeconds: segment.durationSeconds };
      return segment;
    }).finally(() => {
      if (segmentPromises.current.get(key) === operation) segmentPromises.current.delete(key);
      if (generationControllers.current.get(key) === controller) generationControllers.current.delete(key);
    });
    segmentPromises.current.set(key, operation);
    return operation;
  }, []);

  const futureTextAt = useCallback((currentIndex: number, offset: number) => {
    const local = sentenceText(currentIndex + offset);
    if (local) return local;
    return upcomingSegments[currentIndex + offset - sentenceOffsets.length]?.trim() ?? "";
  }, [sentenceOffsets.length, sentenceText, upcomingSegments]);

  const bufferedAudioSeconds = useCallback((fromIndex: number) => {
    let total = 0;
    let offset = 0;
    while (true) {
      const text = futureTextAt(fromIndex, offset);
      if (!text) return total;
      const segment = segments.current.get(text);
      if (!segment) return total;
      total += segment.durationSeconds;
      offset += 1;
    }
  }, [futureTextAt]);

  const prefetchAhead = useCallback(async (fromIndex: number, token: number, minimumSeconds?: number) => {
    const fill = async (): Promise<boolean> => {
      const currentText = sentenceText(fromIndex);
      const rateFactor = lastGeneration.current
        ? getNarrationRealTimeFactor(lastGeneration.current.generationMs, lastGeneration.current.durationSeconds, playbackRate.current)
        : null;
      const targetSeconds = rateFactor === null
        ? INITIAL_NARRATION_BUFFER_SECONDS
        : getTargetBufferedAudioSeconds(rateFactor, playbackRate.current);
      const requiredSeconds = minimumSeconds ?? targetSeconds;
      const readyOffset = minimumSeconds === undefined ? 1 : 0;
      const readySeconds = bufferedAudioSeconds(fromIndex + readyOffset);
      updateNarrationBufferDiagnostics(readySeconds);
      if (!currentText || readySeconds >= requiredSeconds || token !== requestSequence.current) return true;
      let offset = readyOffset;
      while (futureTextAt(fromIndex, offset) && segments.current.has(futureTextAt(fromIndex, offset))) offset += 1;
      const nextText = futureTextAt(fromIndex, offset);
      if (!nextText) return true;
      prefetchedText.current.add(nextText);
      if (fromIndex + offset >= sentenceOffsets.length) crossSlidePrefetchedText.current.add(nextText);
      try {
        await getSegment(nextText, 10 + offset);
        return token === requestSequence.current ? fill() : false;
      } catch (error) {
        if (token !== requestSequence.current || (error instanceof DOMException && error.name === "AbortError")) return false;
        const reason = error instanceof Error ? error.message : "unknown error";
        setMessage("Kokoro could not prepare the next segment: " + reason);
        setFatalError(reason);
        return false;
      }
    };
    return fill();
  }, [bufferedAudioSeconds, futureTextAt, getSegment, sentenceOffsets.length, sentenceText]);

  const playSentence = useCallback(async (index: number, intent: "sequential" | "seek" = "sequential") => {
    if (deviceVoice) { speakFrom(index); return; }
    const token = intent === "seek" ? ++requestSequence.current : requestSequence.current;
    const target = Math.max(0, Math.min(sentenceOffsets.length - 1, index));
    const targetText = sentenceText(target);
    if (!targetText) return;
    if (intent === "seek") {
      let aborted = 0;
      for (const [text, controller] of generationControllers.current) {
        if (text !== targetText && !segments.current.has(text)) {
          controller.abort();
          generationControllers.current.delete(text);
          segmentPromises.current.delete(text);
          aborted += 1;
        }
      }
      recordNarrationSeekAborts(aborted);
      cancelSpeech();
    }
    audioRef.current?.pause();
    setActiveSentence(target);
    onSentenceChange?.(target);
    onWordRangeChange?.(null);
    setBuffering(true);
    setFatalError("");
    setMessage("Buffering Kokoro audio…");
    try {
      const segment = await getSegment(targetText, 0, true);
      if (token !== requestSequence.current) return;
      if (prefetchedText.current.delete(targetText)) {
        recordNarrationPrefetchUsed(crossSlidePrefetchedText.current.delete(targetText));
      }
      const nextUrl = URL.createObjectURL(segment.audio);
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = nextUrl;
      audioPreparationStarted.current = performance.now();
      setAudioPreparationMs(null);
      setAudioTime(0);
      setAudioDuration(segment.durationSeconds);
      setAudioUrl(nextUrl);
      setLoadProgress(null);
      setMessage("Kokoro · " + (segment.device === "webgpu" ? "WebGPU" : "WASM") + " " + segment.precision + (segment.cached ? " · cached" : ""));
      if (!kokoroHasPlayed.current) {
        initialBufferPending.current = true;
        await prefetchAhead(target, token, INITIAL_NARRATION_BUFFER_SECONDS);
        if (token !== requestSequence.current) return;
        initialBufferPending.current = false;
        setBuffering(false);
      } else {
        void prefetchAhead(target, token);
      }
    } catch (error) {
      if (token !== requestSequence.current || (error instanceof DOMException && error.name === "AbortError")) return;
      playbackActive.current = false;
      setPlaying(false);
      setBuffering(false);
      setLoadProgress(null);
      const reason = error instanceof Error ? error.message : "Unknown local narration failure.";
      setMessage("Kokoro narration stopped: " + reason);
      setFatalError(reason);
    }
  }, [cancelSpeech, deviceVoice, getSegment, onSentenceChange, onWordRangeChange, prefetchAhead, sentenceOffsets.length, sentenceText, speakFrom]);

  const prepareForSeek = useCallback((index: number) => {
    audioRef.current?.pause();
    setAudioUrl("");
    setAudioDuration(0);
    setAudioTime(0);
    setFatalError("");
    void playSentence(index, "seek");
  }, [playSentence]);

  const seekSentence = useCallback((index: number) => {
    const target = Math.max(0, Math.min(sentenceOffsets.length - 1, index));
    setActiveSentence(target);
    onProgress?.(target / Math.max(1, sentenceOffsets.length));
    prepareForSeek(target);
  }, [onProgress, prepareForSeek, sentenceOffsets.length]);

  useEffect(() => {
    setSupported(typeof window !== "undefined" && "Audio" in window);
    return subscribeNarrationDiagnostics(setDiagnostics);
  }, []);

  useEffect(() => () => {
    for (const controller of generationControllers.current.values()) controller.abort();
    cancelSpeech();
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    updateNarrationBufferDiagnostics(0);
    window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: false } }));
  }, [cancelSpeech]);

  useEffect(() => {
    if (previousSlideId.current === slideId) return;
    previousSlideId.current = slideId;
    boundaryWaitIsSlide.current = boundaryWaitStartedAt.current > 0;
    // Retire stale UI continuations while keeping the old in-flight work alive
    // for its text cache and any cross-slide prefetch already queued.
    requestSequence.current += 1;
    setActiveSentence(0);
    setMessage("");
    if (playbackActive.current) void playSentence(0, "sequential");
  }, [playSentence, slideId]);

  useEffect(() => {
    playbackRate.current = rate;
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = rate;
    audio.volume = volume;
    if (audioUrl && audio.paused && playing && !buffering) void audio.play().catch(() => {});
  }, [audioUrl, buffering, playing, rate, volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audioUrl || !audio || !playing || suspended || buffering) return;
    void audio.play().catch(error => {
      if (!playbackActive.current) return;
      playbackActive.current = false;
      setPlaying(false);
      setBuffering(false);
      const reason = error instanceof Error ? error.message : "The browser could not decode or play the local audio.";
      setMessage("Kokoro audio could not be played: " + reason);
      setFatalError(reason);
    });
  }, [activeSentence, audioUrl, buffering, playing, suspended]);

  useEffect(() => {
    if (suspended) {
      if (suspensionActive.current) return;
      suspensionActive.current = true;
      resumeAfterSuspension.current = playbackActive.current;
      playbackActive.current = false;
      setPlaying(false);
      audioRef.current?.pause();
      window.speechSynthesis?.pause();
      window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: false } }));
      return;
    }
    if (!suspensionActive.current) return;
    suspensionActive.current = false;
    if (!resumeAfterSuspension.current) return;
    resumeAfterSuspension.current = false;
    playbackActive.current = true;
    setPlaying(true);
    window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: true } }));
    if (deviceVoice) speakFrom(activeSentence);
    else if (audioUrl && audioRef.current) void audioRef.current.play().catch(() => {});
    else void playSentence(activeSentence, "sequential");
  }, [activeSentence, audioUrl, deviceVoice, playSentence, speakFrom, suspended]);

  const togglePlayback = useCallback(() => {
    if (!supported) { setMessage("Generated audio playback is not supported in this browser."); return false; }
    if (playing) {
      playbackActive.current = false;
      setPlaying(false);
      audioRef.current?.pause();
      window.speechSynthesis?.pause();
      window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: false } }));
      return false;
    }
    playbackActive.current = true;
    setPlaying(true);
    window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: true } }));
    if (deviceVoice) speakFrom(activeSentence);
    else if (fatalError || !audioUrl) {
      setFatalError("");
      void playSentence(activeSentence, fatalError ? "seek" : "sequential");
    }
    return true;
  }, [activeSentence, audioUrl, deviceVoice, fatalError, playSentence, playing, speakFrom, supported]);

  const restart = useCallback(() => {
    onWordRangeChange?.(null);
    setActiveSentence(0);
    if (audioUrl && activeSentence === 0 && audioRef.current) audioRef.current.currentTime = 0;
    else {
      setAudioUrl("");
      setAudioDuration(0);
      setAudioTime(0);
      void playSentence(0, "seek");
    }
    onSentenceChange?.(0);
  }, [activeSentence, audioUrl, onSentenceChange, onWordRangeChange, playSentence]);

  const chooseDeviceVoice = useCallback(() => {
    if (!("speechSynthesis" in window)) return;
    setDeviceVoice(true);
    setFatalError("");
    setAudioUrl("");
    setBuffering(false);
    playbackActive.current = true;
    setPlaying(true);
    setMessage("Using your device voice because Kokoro stopped: " + fatalError);
    window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: true } }));
    speakFrom(activeSentence);
  }, [activeSentence, fatalError, speakFrom]);
  const retryKokoro = useCallback(() => {
    setDeviceVoice(false);
    setFatalError("");
    setAudioUrl("");
    setAudioDuration(0);
    void prepareForSeek(activeSentence);
  }, [activeSentence, prepareForSeek]);

  useImperativeHandle(ref, () => ({ togglePlayback, restart, seekSentence }), [restart, seekSentence, togglePlayback]);

  const controls = {
    play: <button type="button" className="lecture-narration-play" aria-label={buffering ? "Buffering narration" : playing ? "Pause lecture" : "Play lecture"} aria-pressed={playing} disabled={!script.trim()} onClick={togglePlayback}>{buffering ? <LoaderCircle className="lecture-narration-spinner" size={18} aria-hidden="true"/> : playing ? <Pause size={18}/> : <Play size={18}/>}</button>,
    time: audioDuration > 0 ? <span className="lecture-narration-time" aria-live="off">Sentence {activeSentence + 1} · {formatTime(audioTime)}</span> : null,
  };
  const realTimeFactor = diagnostics.lastGenerationMs !== null && diagnostics.lastAudioDurationSeconds !== null
    ? getNarrationRealTimeFactor(diagnostics.lastGenerationMs, diagnostics.lastAudioDurationSeconds, rate) : null;

  return <>
    <audio ref={audioRef} src={audioUrl || undefined} preload="auto" onCanPlay={() => {
      if (audioPreparationStarted.current) setAudioPreparationMs(performance.now() - audioPreparationStarted.current);
      if (!initialBufferPending.current) setBuffering(false);
    }} onPlaying={() => {
      kokoroHasPlayed.current = true;
      if (boundaryWaitStartedAt.current > 0) {
        recordNarrationBoundaryWait(performance.now() - boundaryWaitStartedAt.current, boundaryWaitIsSlide.current);
        boundaryWaitStartedAt.current = 0;
        boundaryWaitIsSlide.current = false;
      }
      if (!initialBufferPending.current) setBuffering(false);
    }} onLoadedMetadata={event => setAudioDuration(event.currentTarget.duration || audioDuration)} onTimeUpdate={event => {
      const audio = event.currentTarget;
      setAudioTime(audio.currentTime);
      onProgress?.((activeSentence + audio.currentTime / Math.max(0.01, audio.duration || audioDuration)) / Math.max(1, sentenceOffsets.length));
    }} onEnded={() => {
      if (!playbackActive.current) return;
      boundaryWaitStartedAt.current = performance.now();
      if (deviceVoice) {
        if (hasNext) onNext();
        else { playbackActive.current = false; setPlaying(false); }
        return;
      }
      const next = activeSentence + 1;
      if (next < sentenceOffsets.length) void playSentence(next, "sequential");
      else if (hasNext) onNext();
      else {
        playbackActive.current = false;
        setPlaying(false);
        window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: false } }));
      }
    }} onError={() => {
      if (!audioUrl || !playbackActive.current) return;
      const reason = "The browser could not decode or play the generated Kokoro audio.";
      playbackActive.current = false;
      setPlaying(false);
      setBuffering(false);
      setMessage("Kokoro audio failed: " + reason);
      setFatalError(reason);
    }}/>

    {renderControls(controls)}
    <p className="lecture-narration-status" role="status" aria-live="polite">
      {buffering && loadProgress !== null ? "Loading Kokoro model · " + Math.round(loadProgress) + "%" : message}
    </p>
    {fatalError && <div className="lecture-narration-recovery" role="group" aria-label="Narration recovery">
      <button type="button" onClick={retryKokoro}>Retry Kokoro</button>
      {"speechSynthesis" in window && <button type="button" onClick={chooseDeviceVoice}>Use device voice</button>}
    </div>}
    {process.env.NODE_ENV === "development" && <details className="lecture-narration-diagnostics">
      <summary>Narration diagnostics</summary>
      <dl>
        <dt>Backend / precision</dt><dd>{diagnostics.backend} · {diagnostics.precision}</dd>
        <dt>Model load / download / init</dt><dd>{milliseconds(diagnostics.modelLoadMs)} / {milliseconds(diagnostics.downloadMs)} / {milliseconds(diagnostics.initializationMs)}</dd>
        <dt>Queue / inference / packing</dt><dd>{milliseconds(diagnostics.lastQueueWaitMs)} / {milliseconds(diagnostics.lastGenerationMs)} / {milliseconds(diagnostics.lastAudioPackMs)}</dd>
        <dt>Generated audio / RTF</dt><dd>{diagnostics.lastAudioDurationSeconds?.toFixed(2) ?? "—"} s / {realTimeFactor?.toFixed(3) ?? "—"}</dd>
        <dt>Segments / total audio / inference</dt><dd>{diagnostics.generatedSegments} / {diagnostics.totalAudioSeconds.toFixed(1)} s / {milliseconds(diagnostics.totalGenerationMs)}</dd>
        <dt>Backend changes / prefetch used</dt><dd>{diagnostics.backendChanges} / {diagnostics.prefetchedSegmentsUsed} (cross-slide {diagnostics.crossSlidePrefetchUsed})</dd>
        <dt>Seek-cancelled segments</dt><dd>{diagnostics.seekAbortedSegments}</dd>
        <dt>Sentence boundary waits</dt><dd>{diagnostics.sentenceBoundaryWaitCount} · avg {diagnostics.sentenceBoundaryWaitCount ? (diagnostics.sentenceBoundaryWaitMs / diagnostics.sentenceBoundaryWaitCount).toFixed(0) : "0"} ms · max {diagnostics.sentenceBoundaryWaitMaxMs.toFixed(0)} ms</dd>
        <dt>Slide boundary waits</dt><dd>{diagnostics.slideBoundaryWaitCount} · avg {diagnostics.slideBoundaryWaitCount ? (diagnostics.slideBoundaryWaitMs / diagnostics.slideBoundaryWaitCount).toFixed(0) : "0"} ms · max {diagnostics.slideBoundaryWaitMaxMs.toFixed(0)} ms</dd>
        <dt>Audio preparation</dt><dd>{milliseconds(audioPreparationMs)}</dd>
        <dt>Queue / ready audio</dt><dd>{diagnostics.queueDepth} queued / {diagnostics.bufferedAudioSeconds.toFixed(1)} s</dd>
        <dt>Cache hits / cancelled / timeouts</dt><dd>{diagnostics.cacheHits} / {diagnostics.cancellations} / {diagnostics.timeouts}</dd>
        <dt>Fallback reason</dt><dd>{diagnostics.fallbackReason ?? "None"}</dd>
      </dl>
      <p>Target ready audio: {BASE_NARRATION_BUFFER_SECONDS}s base; initial segment is generated before playback. Renderer memory measurement is unavailable in this browser build.</p>
    </details>}
  </>;
});

export default LectureNarrationControls;
