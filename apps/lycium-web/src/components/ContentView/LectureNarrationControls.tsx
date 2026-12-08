"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import { useSupabaseCourseAuth } from "../../hooks/useSupabaseCourseAuth";
import { getLectureNarration } from "../../runtime/lectureNarrationCache";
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
  const auth = useSupabaseCourseAuth();
  const [supported, setSupported] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [generating, setGenerating] = useState(false);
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
  const audioSentenceIndex = useRef(0);
  const generationController = useRef<AbortController | null>(null);
  const suspensionActive = useRef(false);
  const resumeAfterSuspension = useRef(false);

  const normalizedScript = script;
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
      const sentenceIndex = sentenceOffsets.reduce((current, offset, index) => offset <= next ? index : current, 0);
      const sentenceStart = sentenceOffsets[sentenceIndex] ?? 0;
      const sentenceEnd = sentenceOffsets[sentenceIndex + 1] ?? normalizedScript.length;
      onProgress?.((sentenceIndex + (next - sentenceStart) / Math.max(1, sentenceEnd - sentenceStart)) / Math.max(1, sentenceOffsets.length));
      const currentSentence = sentenceOffsets.reduce((current, offset, index) => offset <= next ? index : current, 0);
      onSentenceChange?.(currentSentence);
      if (event.name === "word" && Number.isFinite(event.charLength) && event.charLength > 0) onWordRangeChange?.({ start: next, end: Math.min(normalizedScript.length, next + event.charLength) });
    };
    utterance.onend = () => {
      if (id !== utteranceId.current || !playingRef.current) return;
      positionRef.current = normalizedScript.length;
      if (hasNext) onNext();
      else { playingRef.current = false; setPlaying(false); window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: false } })); }
    };
    utterance.onerror = event => {
      if (id !== utteranceId.current || event.error === "canceled" || event.error === "interrupted") return;
      playingRef.current = false;
      setPlaying(false);
      setMessage("Narration could not start. Continue with the script or try another browser.");
      window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: false } }));
    };
    window.speechSynthesis.resume();
    window.speechSynthesis.speak(utterance);
    return true;
  }, [cancelDeviceSpeech, hasNext, normalizedScript, onNext, onSentenceChange, onWordRangeChange, rate, sentenceOffsets, volume, onProgress]);

  const startNarration = useCallback(async () => {
    if (!normalizedScript.trim()) return;
    generationController.current?.abort();
    cancelDeviceSpeech();
    const controller = new AbortController();
    generationController.current = controller;
    setGenerating(true);
    setMessage("");
    try {
      const index = sentenceOffsets.reduce((current, offset, index) => offset <= positionRef.current ? index : current, 0);
      audioSentenceIndex.current = index;
      const sentence = normalizedScript.slice(sentenceOffsets[index] ?? 0, sentenceOffsets[index + 1] ?? normalizedScript.length);
      onSentenceChange?.(index);
      const blob = await getLectureNarration(sentence, auth.session?.accessToken, controller.signal);
      if (controller.signal.aborted) return;
      const url = URL.createObjectURL(blob);
      objectUrlRef.current = url;
      pendingAudioPlay.current = playingRef.current;
      setAudioDuration(0);
      setAudioTime(0);
      setAudioUrl(url);
      setMessage("Marin · OpenAI narration · cached on this device.");
    } catch (error) {
      if (controller.signal.aborted) return;
      setMessage(`${error instanceof Error ? error.message : "Cached narration is unavailable."} Using browser narration for this slide.`);
      if (!speakDeviceFrom(positionRef.current)) { playingRef.current = false; setPlaying(false); }
    } finally {
      if (generationController.current === controller) generationController.current = null;
      if (!generationController.current) setGenerating(false);
    }
  }, [auth.session?.accessToken, normalizedScript, speakDeviceFrom, cancelDeviceSpeech, sentenceOffsets, onSentenceChange]);

  useEffect(() => {
    if (!audioUrl || !playing) return;
    let frame = 0;
    const tick = () => {
      const audio = audioRef.current;
      if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
        setAudioTime(audio.currentTime);
        onProgress?.((audioSentenceIndex.current + audio.currentTime / audio.duration) / Math.max(1, sentenceOffsets.length));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [audioUrl, playing, onProgress, sentenceOffsets.length]);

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
      window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: false } }));
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, [cancelDeviceSpeech]);

  useEffect(() => {
    positionRef.current = 0;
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
    if (playingRef.current && !generating && !audioUrl && positionRef.current < normalizedScript.length) speakDeviceFrom(positionRef.current);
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
      window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: false } }));
      return;
    }
    if (!suspensionActive.current) return;
    suspensionActive.current = false;
    if (!resumeAfterSuspension.current) return;
    resumeAfterSuspension.current = false;
    playingRef.current = true;
    setPlaying(true);
    window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: true } }));
    if (audioUrl && audioRef.current) void audioRef.current.play().catch(() => startNarration());
    else if (!speakDeviceFrom(positionRef.current)) void startNarration();
  }, [audioUrl, generating, speakDeviceFrom, startNarration, suspended]);

  const togglePlayback = useCallback(() => {
    if (!supported) { setMessage("Narrated playback is not supported in this browser."); return false; }
    if (generating) {
      generationController.current?.abort();
      cancelDeviceSpeech();
      playingRef.current = false;
      setPlaying(false);
      setGenerating(false);
      window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: false } }));
      return false;
    }
    if (playing) {
      playingRef.current = false;
      setPlaying(false);
      audioRef.current?.pause();
      window.speechSynthesis?.pause();
      pendingAudioPlay.current = false;
      window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: false } }));
      return false;
    }
    playingRef.current = true;
    setPlaying(true);
    window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: true } }));
    const audio = audioRef.current;
    if (audioUrl && audio) void audio.play().catch(() => startNarration());
    else void startNarration();
    return true;
  }, [audioUrl, cancelDeviceSpeech, generating, playing, startNarration, supported]);

  const restart = useCallback(() => {
    positionRef.current = 0;
    setAudioTime(0);
    onSentenceChange?.(0);
    onWordRangeChange?.(null);
    if (audioRef.current) audioRef.current.currentTime = 0;
    if (playingRef.current && !audioUrl) speakDeviceFrom(0);
  }, [audioUrl, onSentenceChange, onWordRangeChange, speakDeviceFrom]);

  const seekSentence = useCallback((index: number) => {
    const offset = sentenceOffsets[index] ?? 0;
    generationController.current?.abort();
    setGenerating(false);
    cancelDeviceSpeech();
    clearAudio();
    positionRef.current = offset;
    onProgress?.(index / Math.max(1, sentenceOffsets.length));
    if (playingRef.current) void startNarration();
  }, [sentenceOffsets, clearAudio, cancelDeviceSpeech, onProgress, startNarration]);
  useImperativeHandle(ref, () => ({ togglePlayback, restart, seekSentence }), [restart, togglePlayback, seekSentence]);

  const controls = {
    play: <button type="button" className="lecture-narration-play" aria-label={generating ? "Cancel narration generation" : playing ? "Pause narration" : "Play narration"} aria-pressed={playing} disabled={!normalizedScript} onClick={togglePlayback}>{generating ? <span aria-hidden="true">…</span> : playing ? <Pause size={18}/> : <Play size={18}/>}</button>,
    time: audioDuration > 0 ? <span className="lecture-narration-time" aria-live="off">{formatTime(audioTime)} / {formatTime(audioDuration)}</span> : null,
  };

  return <>
    <audio ref={audioRef} src={audioUrl || undefined} preload="metadata" onLoadedMetadata={event => setAudioDuration(event.currentTarget.duration || 0)} onTimeUpdate={event => setAudioTime(event.currentTarget.currentTime)} onEnded={() => {
      const nextSentence = audioSentenceIndex.current + 1;
      if (playingRef.current && nextSentence < sentenceOffsets.length) {
        positionRef.current = sentenceOffsets[nextSentence]!;
        if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = "";
        setAudioUrl("");
        void startNarration();
        return;
      }
      positionRef.current = normalizedScript.length;
      if (playingRef.current && hasNext) onNext();
      else { playingRef.current = false; setPlaying(false); window.dispatchEvent(new CustomEvent("lycium:narration-state", { detail: { active: false } })); }
    }} />
    {renderControls(controls)}
    <p className="lecture-narration-status" role="status">{message}</p>
  </>;
});

export default LectureNarrationControls;
