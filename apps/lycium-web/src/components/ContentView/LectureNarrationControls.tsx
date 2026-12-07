"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw, RotateCw, SkipBack, SkipForward, Volume2 } from "lucide-react";
import { useSupabaseCourseAuth } from "../../hooks/useSupabaseCourseAuth";
import { getLectureNarration } from "../../runtime/lectureNarrationCache";
import "./lectureNarration.css";

type Props = {
  slideId: string;
  script: string;
  activeSentenceIndex: number;
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onSentenceChange?: (sentenceIndex: number) => void;
  sentenceStarts?: number[];
  onWordRangeChange?: (range: { start: number; end: number } | null) => void;
  suspended?: boolean;
};

const RATES = [0.75, 1, 1.25, 1.5];
const SPEAKING_WORDS_PER_MINUTE = 140;

function formatTime(seconds: number) {
  const value = Math.max(0, Math.floor(seconds));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}

export default function LectureNarrationControls({ slideId, script, activeSentenceIndex, hasPrevious, hasNext, onPrevious, onNext, onSentenceChange, sentenceStarts, onWordRangeChange, suspended = false }: Props) {
  const auth = useSupabaseCourseAuth();
  const [supported, setSupported] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [rate, setRate] = useState(1);
  const [volume, setVolume] = useState(1);
  const [position, setPosition] = useState(0);
  const [audioUrl, setAudioUrl] = useState("");
  const [audioTime, setAudioTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [message, setMessage] = useState("");
  const audioRef = useRef<HTMLAudioElement>(null);
  const objectUrlRef = useRef("");
  const utteranceId = useRef(0);
  const playingRef = useRef(false);
  const positionRef = useRef(0);
  const pendingAudioPlay = useRef(false);
  const generationController = useRef<AbortController | null>(null);
  const suspensionActive = useRef(false);
  const resumeAfterSuspension = useRef(false);

  const normalizedScript = script;
  const estimatedDuration = normalizedScript.trim() ? normalizedScript.trim().split(/\s+/).length / SPEAKING_WORDS_PER_MINUTE * 60 / rate : 0;
  const duration = audioDuration || estimatedDuration;
  const progress = audioDuration ? Math.min(1, audioTime / audioDuration) : normalizedScript.length ? position / normalizedScript.length : 0;
  const elapsed = audioDuration ? audioTime : estimatedDuration * progress;
  const sentenceOffsets = useMemo(() => {
    if (sentenceStarts?.length) return sentenceStarts;
    if (!normalizedScript) return [];
    if (typeof Intl.Segmenter === "function") {
      return Array.from(
        new Intl.Segmenter(undefined, { granularity: "sentence" }).segment(normalizedScript),
        part => part.index,
      );
    }
    return [0, ...Array.from(normalizedScript.matchAll(/[.!?]\s+/g), match => match.index + match[0].length)]
      .filter(offset => offset < normalizedScript.length);
  }, [normalizedScript, sentenceStarts]);
  // Cached audio currently has no reviewed timing map. Do not infer cue timing
  // from elapsed-percentage; only device speech boundaries or manual steps move scenes.
  const scriptPosition = position;
  const sentenceIndex = sentenceOffsets.reduce((current, offset, index) => offset <= scriptPosition ? index : current, 0);
  const selectedSentenceIndex = sentenceOffsets.length ? Math.max(0, Math.min(sentenceOffsets.length - 1, activeSentenceIndex)) : sentenceIndex;


  const cancelDeviceSpeech = useCallback(() => {
    utteranceId.current += 1;
    window.speechSynthesis?.cancel();
  }, []);

  const speakDeviceFrom = useCallback((start: number) => {
    if (!("speechSynthesis" in window) || !normalizedScript) return false;
    cancelDeviceSpeech();
    const id = utteranceId.current;
    const utterance = new SpeechSynthesisUtterance(normalizedScript.slice(start));
    utterance.rate = rate;
    utterance.volume = volume;
    utterance.lang = document.documentElement.lang || "en-US";
    utterance.onboundary = event => {
      if (id !== utteranceId.current || !Number.isFinite(event.charIndex)) return;
      const next = Math.min(normalizedScript.length, start + event.charIndex);
      positionRef.current = next;
      setPosition(next);
      const currentSentence = sentenceOffsets.reduce((current, offset, index) => offset <= next ? index : current, 0);
      onSentenceChange?.(currentSentence);
      if (event.name === "word" && Number.isFinite(event.charLength) && event.charLength > 0) onWordRangeChange?.({ start: next, end: Math.min(normalizedScript.length, next + event.charLength) });
    };
    utterance.onend = () => {
      if (id !== utteranceId.current || !playingRef.current) return;
      positionRef.current = normalizedScript.length;
      setPosition(normalizedScript.length);
      if (hasNext) onNext();
      else { playingRef.current = false; setPlaying(false); }
    };
    utterance.onerror = event => {
      if (id !== utteranceId.current || event.error === "canceled" || event.error === "interrupted") return;
      playingRef.current = false;
      setPlaying(false);
      setMessage("Narration could not start. Continue with the script or try another browser.");
    };
    window.speechSynthesis.speak(utterance);
    return true;
  }, [cancelDeviceSpeech, hasNext, normalizedScript, onNext, onSentenceChange, onWordRangeChange, rate, sentenceOffsets, volume]);

  const startNarration = useCallback(async () => {
    if (!normalizedScript.trim()) return;
    if (!auth.session?.accessToken) {
      if (!speakDeviceFrom(positionRef.current)) setMessage("Sign in with an OpenAI provider to generate cached narration. This browser does not support device narration.");
      else setMessage("Using browser narration. Sign in with an OpenAI provider to generate and cache a studio voice.");
      return;
    }
    const controller = new AbortController();
    generationController.current = controller;
    setGenerating(true);
    setMessage("");
    try {
      const blob = await getLectureNarration(normalizedScript, auth.session.accessToken, controller.signal);
      if (controller.signal.aborted) return;
      const url = URL.createObjectURL(blob);
      objectUrlRef.current = url;
      pendingAudioPlay.current = playingRef.current;
      setAudioDuration(0);
      setAudioTime(0);
      setAudioUrl(url);
      setMessage("AI-generated narration · cached on this device.");
    } catch (error) {
      if (controller.signal.aborted) return;
      setMessage(`${error instanceof Error ? error.message : "Cached narration is unavailable."} Using browser narration for this slide.`);
      if (!speakDeviceFrom(positionRef.current)) { playingRef.current = false; setPlaying(false); }
    } finally {
      if (generationController.current === controller) generationController.current = null;
      setGenerating(false);
    }
  }, [auth.session?.accessToken, normalizedScript, speakDeviceFrom]);

  const clearAudio = useCallback(() => {
    pendingAudioPlay.current = false;
    audioRef.current?.pause();
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = "";
    setAudioUrl("");
    setAudioDuration(0);
    setAudioTime(0);
  }, []);

  useEffect(() => {
    setSupported(typeof window !== "undefined" && ("speechSynthesis" in window || "Audio" in window));
    return () => {
      generationController.current?.abort();
      cancelDeviceSpeech();
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, [cancelDeviceSpeech]);

  useEffect(() => {
    positionRef.current = 0;
    setPosition(0);
    setMessage("");
    suspensionActive.current = false;
    resumeAfterSuspension.current = false;
    generationController.current?.abort();
    clearAudio();
    cancelDeviceSpeech();
    if (playingRef.current) void startNarration();
  }, [slideId]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = rate;
    audio.volume = volume;
  }, [audioUrl, rate, volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (audioUrl && audio && pendingAudioPlay.current) {
      pendingAudioPlay.current = false;
      void audio.play().catch(() => {
        playingRef.current = false;
        setPlaying(false);
        setMessage("Playback was blocked by the browser. Press play to continue.");
      });
    }
  }, [audioUrl]);

  useEffect(() => {
    if (playingRef.current && !audioUrl && positionRef.current < normalizedScript.length) speakDeviceFrom(positionRef.current);
    // Browser speech must restart only when rate or volume changes, not for every boundary update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rate, volume]);

  useEffect(() => {
    if (suspended) {
      if (suspensionActive.current) return;
      suspensionActive.current = true;
      resumeAfterSuspension.current = playingRef.current;
      if (generating) { generationController.current?.abort(); setGenerating(false); }
      playingRef.current = false;
      setPlaying(false);
      pendingAudioPlay.current = false;
      audioRef.current?.pause();
      window.speechSynthesis?.pause();
      return;
    }
    if (!suspensionActive.current) return;
    suspensionActive.current = false;
    if (!resumeAfterSuspension.current) return;
    resumeAfterSuspension.current = false;
    playingRef.current = true;
    setPlaying(true);
    if (audioUrl && audioRef.current) void audioRef.current.play().catch(() => startNarration());
    else if (!speakDeviceFrom(positionRef.current)) void startNarration();
  }, [audioUrl, generating, speakDeviceFrom, startNarration, suspended]);

  const togglePlayback = () => {
    if (!supported) { setMessage("Narrated playback is not supported in this browser."); return; }
    if (generating) {
      generationController.current?.abort();
      cancelDeviceSpeech();
      playingRef.current = false;
      setPlaying(false);
      setGenerating(false);
      return;
    }
    if (playing) {
      playingRef.current = false;
      setPlaying(false);
      audioRef.current?.pause();
      window.speechSynthesis?.pause();
      pendingAudioPlay.current = false;
      return;
    }
    playingRef.current = true;
    setPlaying(true);
    const audio = audioRef.current;
    if (audioUrl && audio) void audio.play().catch(() => startNarration());
    else void startNarration();
  };

  const seek = (value: number) => {
    if (audioDuration && audioRef.current) {
      audioRef.current.currentTime = value;
      setAudioTime(value);
      return;
    }
    const next = Math.round(value / Math.max(1, estimatedDuration) * normalizedScript.length);
    positionRef.current = next;
    setPosition(next);
    if (playingRef.current) speakDeviceFrom(next);
    else cancelDeviceSpeech();
  };

  const jumpSentence = (direction: -1 | 1) => {
    const nextSentence = selectedSentenceIndex + direction;
    const offset = sentenceOffsets[nextSentence];
    if (offset === undefined) return;
    if (audioDuration && audioRef.current) {
      // Cached audio has no reviewed timing map yet. Stop it before moving the
      // visual scene so captions and authored native states never drift by guess.
      audioRef.current.pause();
      clearAudio();
      playingRef.current = false;
      setPlaying(false);
      cancelDeviceSpeech();
    }
    positionRef.current = offset;
    setPosition(offset);
    onSentenceChange?.(nextSentence);
    onWordRangeChange?.(null);
    if (playingRef.current) speakDeviceFrom(offset);
    else cancelDeviceSpeech();
  };

  const jump = (direction: "previous" | "next") => {
    generationController.current?.abort();
    audioRef.current?.pause();
    clearAudio();
    cancelDeviceSpeech();
    if (direction === "previous") onPrevious();
    else onNext();
  };

  return <section className="lecture-narration" aria-label="Narrated lecture playback">
    <audio ref={audioRef} src={audioUrl || undefined} preload="metadata" onLoadedMetadata={event => setAudioDuration(event.currentTarget.duration || 0)} onTimeUpdate={event => setAudioTime(event.currentTarget.currentTime)} onEnded={() => {
      positionRef.current = normalizedScript.length;
      setPosition(normalizedScript.length);
      if (playingRef.current && hasNext) onNext();
      else { playingRef.current = false; setPlaying(false); }
    }} />
    <div className="lecture-narration-progress">
      <label className="sr-only" htmlFor={`narration-seek-${slideId}`}>Seek within narration script</label>
      <input id={`narration-seek-${slideId}`} aria-label="Seek within narration script" type="range" min="0" max={Math.max(1, duration)} step="0.1" value={Math.min(duration, elapsed)} disabled={!normalizedScript || !supported} onChange={event => seek(Number(event.target.value))} />
    </div>
    <div className="lecture-narration-controls">
      <div className="lecture-narration-transport">
        <button type="button" aria-label="Previous narrated slide" disabled={!hasPrevious} onClick={() => jump("previous")}><SkipBack size={17}/></button>
        <button type="button" className="lecture-narration-play" aria-label={generating ? "Cancel narration generation" : playing ? "Pause narration" : "Play narration"} aria-pressed={playing} disabled={!normalizedScript} onClick={togglePlayback}>{generating ? <span aria-hidden="true">…</span> : playing ? <Pause size={17}/> : <Play size={17}/>}</button>
        <button type="button" aria-label="Next narrated slide" disabled={!hasNext} onClick={() => jump("next")}><SkipForward size={17}/></button>
        <button type="button" aria-label="Previous sentence" disabled={generating || selectedSentenceIndex === 0} onClick={() => jumpSentence(-1)}><RotateCcw size={16}/></button>
        <button type="button" aria-label="Next sentence" disabled={generating || selectedSentenceIndex + 1 >= sentenceOffsets.length} onClick={() => jumpSentence(1)}><RotateCw size={16}/></button>
      </div>
      <span className="lecture-narration-time" aria-live="off">{formatTime(elapsed)} / {formatTime(duration)}</span>
      <label className="lecture-narration-rate"><span className="sr-only">Narration speed</span><select aria-label="Narration speed" value={rate} onChange={event => setRate(Number(event.target.value))}>{RATES.map(value => <option key={value} value={value}>{value}×</option>)}</select></label>
      <label className="lecture-narration-volume"><Volume2 size={16}/><span className="sr-only">Narration volume</span><input aria-label="Narration volume" type="range" min="0" max="1" step="0.05" value={volume} onChange={event => setVolume(Number(event.target.value))}/></label>
      <span className="lecture-narration-disclosure">{audioUrl ? "AI-generated voice" : "Device voice · fallback"}</span>
    </div>
    <p className="sr-only" role="status">{message}</p>
  </section>;
}
