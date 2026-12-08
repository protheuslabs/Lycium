"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from "react";
import { LoaderCircle, Pause, Play } from "lucide-react";
import { browserKokoroNarrationSource, type NarratedSegment } from "../../runtime/browserKokoroNarration";
import { getAdaptiveNarrationBufferSize, MIN_NARRATION_BUFFER_SEGMENTS } from "../../runtime/lectureNarrationBuffer";
import "./lectureNarration.css";

type Props = {
  slideId: string;
  script: string;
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
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}

const LectureNarrationControls = forwardRef<LecturePlaybackHandle, Props>(function LectureNarrationControls({ slideId, script, hasNext, onNext, onSentenceChange, sentenceStarts, onProgress, onWordRangeChange, suspended = false, rate, volume, renderControls }: Props, ref) {
  const [supported, setSupported] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [audioUrl, setAudioUrl] = useState("");
  const [audioTime, setAudioTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [activeSentence, setActiveSentence] = useState(0);
  const [message, setMessage] = useState("");
  const [loadProgress, setLoadProgress] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const objectUrlRef = useRef("");
  const playbackActive = useRef(false);
  const requestSequence = useRef(0);
  const generationControllers = useRef(new Map<number, AbortController>());
  const segments = useRef(new Map<number, NarratedSegment>());
  const segmentPromises = useRef(new Map<number, Promise<NarratedSegment>>());
  const utteranceId = useRef(0);
  const suspensionActive = useRef(false);
  const resumeAfterSuspension = useRef(false);
  const playbackRate = useRef(rate);
  const bufferAhead = useRef(MIN_NARRATION_BUFFER_SEGMENTS);
  const lastGeneration = useRef<{ generationMs: number; durationSeconds: number } | null>(null);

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
      setMessage("Narration could not start. Continue with the script or try another browser.");
      window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: false } }));
    };
    window.speechSynthesis.resume();
    window.speechSynthesis.speak(utterance);
    return true;
  }, [cancelSpeech, hasNext, onNext, onProgress, onSentenceChange, onWordRangeChange, rate, script, sentenceOffsets, volume]);

  const getSegment = useCallback((index: number, priority: number, signal?: AbortSignal, progress = false) => {
    const cached = segments.current.get(index);
    if (cached) return Promise.resolve(cached);
    const existing = segmentPromises.current.get(index);
    if (existing) return existing;
    const controller = signal ? null : new AbortController();
    const activeSignal = signal ?? controller!.signal;
    if (controller) generationControllers.current.set(index, controller);
    const operation = browserKokoroNarrationSource.generate(sentenceText(index), {
      signal: activeSignal,
      priority,
      onProgress: progress ? state => {
        if (state.phase === "loading-model") {
          setBuffering(true);
          setMessage("Loading on-device narration model…");
          setLoadProgress(typeof state.progress === "number" ? state.progress : null);
        }
      } : undefined,
    }).then(segment => {
      segments.current.set(index, segment);
      lastGeneration.current = { generationMs: segment.generationMs, durationSeconds: segment.durationSeconds };
      bufferAhead.current = getAdaptiveNarrationBufferSize(segment.generationMs, segment.durationSeconds, playbackRate.current);
      return segment;
    }).finally(() => {
      if (segmentPromises.current.get(index) === operation) segmentPromises.current.delete(index);
      if (generationControllers.current.get(index) === controller) generationControllers.current.delete(index);
    });
    segmentPromises.current.set(index, operation);
    return operation;
  }, [sentenceText]);

  const prefetchAhead = useCallback((fromIndex: number, token: number) => {
    for (let offset = 1; offset <= bufferAhead.current; offset += 1) {
      const index = fromIndex + offset;
      if (index >= sentenceOffsets.length || segments.current.has(index) || segmentPromises.current.has(index)) continue;
      void getSegment(index, offset + 1).catch(() => {
        if (token === requestSequence.current) setMessage("The next sentence is not ready yet. Playback will resume when it is buffered.");
      });
    }
  }, [getSegment, sentenceOffsets.length]);

  const playSentence = useCallback(async (index: number) => {
    const token = requestSequence.current;
    const target = Math.max(0, Math.min(sentenceOffsets.length - 1, index));
    if (target < 0) return;
    setActiveSentence(target);
    onSentenceChange?.(target);
    onWordRangeChange?.(null);
    setBuffering(true);
    setMessage("Buffering narration…");
    try {
      const segment = await getSegment(target, 0, undefined, true);
      if (token !== requestSequence.current) return;
      const nextUrl = URL.createObjectURL(segment.audio);
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = nextUrl;
      setAudioTime(0);
      setAudioDuration(segment.durationSeconds);
      setAudioUrl(nextUrl);
      setBuffering(false);
      setLoadProgress(null);
      setMessage(`Kokoro · ${segment.device === "webgpu" ? "WebGPU" : "WASM"}${segment.cached ? " · cached" : ""}`);
      prefetchAhead(target, token);
    } catch (error) {
      if (token !== requestSequence.current || (error instanceof DOMException && error.name === "AbortError")) return;
      setBuffering(false);
      setLoadProgress(null);
      setMessage(`${error instanceof Error ? error.message : "Local Kokoro narration failed."} Using browser speech.`);
      if (playbackActive.current && !speakFrom(target)) {
        playbackActive.current = false;
        setPlaying(false);
      }
    }
  }, [getSegment, onSentenceChange, onWordRangeChange, prefetchAhead, sentenceOffsets.length, speakFrom]);

  const cancelObsolete = useCallback((keepIndex?: number) => {
    requestSequence.current += 1;
    for (const [index, controller] of generationControllers.current) {
      if (index !== keepIndex) {
        controller.abort();
        generationControllers.current.delete(index);
        segmentPromises.current.delete(index);
      }
    }
    for (const index of segments.current.keys()) {
      if (keepIndex === undefined || Math.abs(index - keepIndex) > bufferAhead.current) segments.current.delete(index);
    }
    cancelSpeech();
    return requestSequence.current;
  }, [cancelSpeech]);

  const prepare = useCallback((index: number) => {
    cancelObsolete(index);
    if (audioRef.current) audioRef.current.pause();
    setAudioUrl("");
    setAudioDuration(0);
    setAudioTime(0);
    void playSentence(index);
  }, [cancelObsolete, playSentence]);

  useEffect(() => {
    setSupported(typeof window !== "undefined" && ("speechSynthesis" in window || "Audio" in window));
    return () => {
      for (const controller of generationControllers.current.values()) controller.abort();
      cancelSpeech();
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: false } }));
    };
  }, [cancelSpeech]);

  useEffect(() => {
    setActiveSentence(0);
    setMessage("");
    suspensionActive.current = false;
    resumeAfterSuspension.current = false;
    cancelObsolete(0);
    if (playbackActive.current) prepare(0);
  }, [slideId]);

  useEffect(() => {
    playbackRate.current = rate;
    if (lastGeneration.current) {
      bufferAhead.current = getAdaptiveNarrationBufferSize(
        lastGeneration.current.generationMs,
        lastGeneration.current.durationSeconds,
        rate,
      );
    }
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = rate;
    audio.volume = volume;
  }, [audioUrl, rate, volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audioUrl || !audio || !playing || suspended) return;
    void audio.play().catch(() => {
      setMessage("This browser could not play the generated audio. Using browser speech.");
      setAudioUrl("");
      if (!speakFrom(activeSentence)) { playbackActive.current = false; setPlaying(false); }
    });
  }, [activeSentence, audioUrl, playing, speakFrom, suspended]);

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
    if (audioUrl && audioRef.current) void audioRef.current.play().catch(() => prepare(activeSentence));
    else if (supported) prepare(activeSentence);
    else speakFrom(activeSentence);
  }, [activeSentence, audioUrl, prepare, speakFrom, supported, suspended]);

  const togglePlayback = useCallback(() => {
    if (!supported) { setMessage("Narrated playback is not supported in this browser."); return false; }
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
    if (buffering && !audioUrl) return true;
    if (!audioUrl) prepare(activeSentence);
    return true;
  }, [activeSentence, audioUrl, buffering, playing, prepare, supported]);

  const restart = useCallback(() => {
    onWordRangeChange?.(null);
    if (activeSentence === 0 && audioUrl && audioRef.current) audioRef.current.currentTime = 0;
    else prepare(0);
    setActiveSentence(0);
    onSentenceChange?.(0);
  }, [activeSentence, audioUrl, onSentenceChange, onWordRangeChange, prepare]);

  const seekSentence = useCallback((index: number) => {
    const target = Math.max(0, Math.min(sentenceOffsets.length - 1, index));
    setActiveSentence(target);
    onProgress?.(target / Math.max(1, sentenceOffsets.length));
    prepare(target);
  }, [onProgress, prepare, sentenceOffsets]);

  useImperativeHandle(ref, () => ({ togglePlayback, restart, seekSentence }), [restart, seekSentence, togglePlayback]);

  const controls = {
    play: <button type="button" className="lecture-narration-play" aria-label={buffering ? "Buffering narration" : playing ? "Pause lecture" : "Play lecture"} aria-pressed={playing} disabled={!script.trim()} onClick={togglePlayback}>{buffering ? <LoaderCircle className="lecture-narration-spinner" size={18} aria-hidden="true"/> : playing ? <Pause size={18}/> : <Play size={18}/>}</button>,
    time: audioDuration > 0 ? <span className="lecture-narration-time" aria-live="off">Sentence {activeSentence + 1} · {formatTime(audioTime)}</span> : null,
  };

  return <>
    <audio ref={audioRef} src={audioUrl || undefined} preload="auto" onLoadedMetadata={event => setAudioDuration(event.currentTarget.duration || audioDuration)} onTimeUpdate={event => {
      const audio = event.currentTarget;
      setAudioTime(audio.currentTime);
      onProgress?.((activeSentence + audio.currentTime / Math.max(0.01, audio.duration || audioDuration)) / Math.max(1, sentenceOffsets.length));
    }} onEnded={() => {
      segments.current.delete(activeSentence);
      if (!playbackActive.current) return;
      const next = activeSentence + 1;
      if (next < sentenceOffsets.length) prepare(next);
      else if (hasNext) onNext();
      else {
        playbackActive.current = false;
        setPlaying(false);
        window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: false } }));
      }
    }} onError={() => {
      if (!audioUrl || !playbackActive.current) return;
      setMessage("Local audio could not be played. Using browser speech.");
      setAudioUrl("");
      if (!speakFrom(activeSentence)) { playbackActive.current = false; setPlaying(false); }
    }}/>
    {renderControls(controls)}
    <p className="lecture-narration-status" role="status" aria-live="polite">
      {buffering && loadProgress !== null ? `Loading Kokoro model · ${Math.round(loadProgress)}%` : message}
    </p>
  </>;
});

export default LectureNarrationControls;
