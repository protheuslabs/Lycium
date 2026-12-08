"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { RotateCcw, RotateCw, FileText, Maximize2, Minimize2, Pause, Play, SkipBack, SkipForward, Volume2 } from "lucide-react";
import { createChemistryDemoLecture } from "../Slideshow/chemistryDemoLecture";
import { orderSlideshowObjects, parseSlideshow } from "../Slideshow/slideshowModel";
import { legacyLectureSentences, resolveLectureApplicationConfig } from "../Slideshow/lectureScene";
import SlideObjectView from "../Slideshow/SlideObjectView";
import type { SlideshowDocument, SlideshowSlide } from "../Slideshow/slideshowModel";
import { buildLectureTimeline } from "../Slideshow/lectureTimeline";
import type { EmbedPermissions, HostToEmbedMessage } from "../Embedding/embedProtocol";
import { getPublishedEducationalArtifact } from "../../runtime/supabaseEducationalArtifactRepository";
import LectureNarrationControls from "./LectureNarrationControls";
import { LECTURE_PLAYBACK_RATES, type LecturePlaybackHandle } from "./LectureNarrationControls";
import "../Slideshow/slideshow.css";

const LEGACY_CHEMISTRY_PRESENTATION = "chemistry-atomic-structure-demo";
type PresentationSlide = { slide: SlideshowSlide; sourceIndex: number };

function videoResumeKey(presentation: SlideshowDocument, slide: SlideshowSlide, reference: NonNullable<Extract<SlideshowSlide["objects"][number], { type: "slide-video" }>["videoReference"]>, presentationRef?: string, revision?: number) {
  const source = reference.url;
  let hash = 2166136261;
  for (let index = 0; index < source.length; index++) hash = Math.imul(hash ^ source.charCodeAt(index), 16777619);
  const clip = `${reference.mode ?? "full"}:${reference.startSeconds ?? 0}:${reference.endSeconds ?? ""}`;
  return `lycium-lecture-video:v1:${presentationRef ?? presentation.id}:${revision ?? "local"}:${slide.id}:${hash >>> 0}:${clip}`;
}

function resolvePresentation(presentationRef: string | undefined, snapshot: unknown): SlideshowDocument | null {
  if (snapshot !== undefined) {
    try { return parseSlideshow(snapshot); } catch { return null; }
  }
  return presentationRef === LEGACY_CHEMISTRY_PRESENTATION ? createChemistryDemoLecture() : null;
}

export default function CourseSlideshowBlock({ presentationRef, presentationVersion, presentationDocument, slideIndices, applicationPermissions, onStateChange, onApplicationStateChange }: {
  presentationRef?: string;
  presentationVersion?: number;
  presentationDocument?: unknown;
  slideIndices?: number[];
  applicationPermissions?: EmbedPermissions;
  onStateChange?: (state: { activeSlideId: string; index: number; total: number }) => void;
  onApplicationStateChange?: (applicationObjectId: string, state: unknown) => void;
}) {
  const [remotePresentation, setRemotePresentation] = useState<SlideshowDocument | null>(null);
  const localPresentation = useMemo(() => resolvePresentation(presentationRef, presentationDocument), [presentationRef, presentationDocument]);
  useEffect(() => {
    let active = true;
    setRemotePresentation(null);
    if (localPresentation || !presentationRef || !presentationVersion) return;
    void getPublishedEducationalArtifact(presentationRef, presentationVersion).then(value => {
      if (!active || !value) return;
      try { setRemotePresentation(parseSlideshow(value.document)); } catch { setRemotePresentation(null); }
    }).catch(() => { if (active) setRemotePresentation(null); });
    return () => { active = false; };
  }, [localPresentation, presentationRef, presentationVersion]);
  const presentation = localPresentation ?? remotePresentation;
  const slides = useMemo<PresentationSlide[]>(() => {
    if (!presentation) return [];
    const indices = Array.isArray(slideIndices) && slideIndices.length ? slideIndices : presentation.slides.map((_, index) => index);
    return indices.flatMap(sourceIndex => presentation.slides[sourceIndex] ? [{ slide: presentation.slides[sourceIndex]!, sourceIndex }] : []);
  }, [presentation, slideIndices]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showTranscript, setShowTranscript] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [stageMaxHeight, setStageMaxHeight] = useState<number | null>(null);
  const narrationProgress = useRef(0);
  const [activeSentenceIndex, setActiveSentenceIndex] = useState(0);
  const [activeClipSeconds, setActiveClipSeconds] = useState<number | null>(null);
  const [activeVideoDuration, setActiveVideoDuration] = useState<number | null>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [playbackVolume, setPlaybackVolume] = useState<number>(1);
  const [appliedClipSeek, setAppliedClipSeek] = useState<number | undefined>();
  const seekTimerRef = useRef<number | null>(null);
  const [manualSceneMode, setManualSceneMode] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [activeWordRange, setActiveWordRange] = useState<{ start: number; end: number } | null>(null);
  const [hoveredTimeline, setHoveredTimeline] = useState<string | null>(null);
  const rootRef = useRef<HTMLElement>(null);
  const playbackRef = useRef<LecturePlaybackHandle>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const [playbackFeedback, setPlaybackFeedback] = useState<"play" | "pause" | null>(null);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const videoCommandSequence = useRef(0);
  const [videoPlaybackCommand, setVideoPlaybackCommand] = useState<Extract<HostToEmbedMessage, { type: "video-playback" }>>();
  const transcriptRef = useRef<HTMLElement>(null);
  const active = slides[activeIndex];
  const activeHasVideo = active?.slide.objects.some(object => object.type === "slide-video") ?? false;
  const activeVideoObject = active?.slide.objects.find((object): object is Extract<typeof object, { type: "slide-video" }> => object.type === "slide-video");
  const activeVideoResumeKey = active && activeVideoObject ? videoResumeKey(presentation ?? createChemistryDemoLecture(), active.slide, activeVideoObject.videoReference, presentationRef, presentationVersion) : undefined;
  const activationRef = useRef({ slideId: active?.slide.id ?? "", token: 0 });
  const activeActivationToken = activationRef.current.token;
  const sentences = useMemo(() => active ? (active.slide.lecture?.sentences ?? legacyLectureSentences(active.slide.notes)) : [], [active?.slide.id, active?.slide.notes, active?.slide.lecture]);
  const narrationParts = useMemo(() => sentences.map(sentence => sentence.spokenText ?? sentence.text), [sentences]);
  const narrationScript = useMemo(() => narrationParts.join(""), [narrationParts]);
  const upcomingNarrationSegments = useMemo(() => slides.slice(activeIndex + 1).flatMap(({ slide }) =>
    (slide.lecture?.sentences ?? legacyLectureSentences(slide.notes)).map(sentence => (sentence.spokenText ?? sentence.text).trim()).filter(Boolean),
  ), [activeIndex, slides]);
  const sentenceStarts = useMemo(() => narrationParts.map((_, index) => narrationParts.slice(0, index).reduce((offset, text) => offset + text.length, 0)), [narrationParts]);
  const canHighlightNarrationWords = sentences.every(sentence => !sentence.spokenText || sentence.spokenText === sentence.text);
  const sceneConfigs = useMemo(() => active ? resolveLectureApplicationConfig(active.slide, activeSentenceIndex) : new Map(), [active?.slide.id, activeSentenceIndex]);
  const reactionCommandFor = (lineageId: string) => {
    const cues = active?.slide.lecture?.cues.filter(cue => cue.targetLineageId === lineageId && cue.operation?.type === "play-reaction") ?? [];
    const current = cues.filter(cue => (active?.slide.lecture?.sentences.findIndex(sentence => sentence.id === cue.sentenceId) ?? Number.MAX_SAFE_INTEGER) <= activeSentenceIndex).at(-1);
    if (!current) return cues.length ? { operation: "reset" as const, token: `${active?.slide.id}:reaction-reset:${activeActivationToken}` } : undefined;
    const cueIndex = active?.slide.lecture?.sentences.findIndex(sentence => sentence.id === current.sentenceId) ?? -1;
    const operation = !manualSceneMode && cueIndex === activeSentenceIndex ? "play" as const : "complete" as const;
    return { operation, token: `${active?.slide.id}:${current.sentenceId}:${operation}:${activeActivationToken}` };
  };
  const timeline = useMemo(() => buildLectureTimeline(slides.map(({slide}) => { const video=slide.objects.find(object=>object.type==="slide-video")?.videoReference; const clipSeconds=video?.mode==="excerpt"&&video.endSeconds!==undefined ? video.endSeconds-(video.startSeconds??0) : undefined; return {id:slide.id,title:slide.title,sentenceCount:(slide.lecture?.sentences?.length ?? legacyLectureSentences(slide.notes).length),...(clipSeconds&&clipSeconds>0?{clipSeconds,clipStartSeconds:video?.startSeconds??0}:{})}; })), [slides]);
  const activeTimelineSegment = timeline.segments[activeIndex];
  const timelineValue = activeTimelineSegment?.clipSeconds && activeClipSeconds !== null
    ? activeTimelineSegment.start + Math.max(0, Math.min(1, (activeClipSeconds - (activeTimelineSegment.clipStartSeconds ?? 0)) / activeTimelineSegment.clipSeconds)) * (activeTimelineSegment.end - activeTimelineSegment.start)
    : slides.length > 1 ? (activeIndex + (sentences.length ? Math.max(narrationProgress.current, activeSentenceIndex / sentences.length) : 0)) / slides.length : (sentences.length ? Math.max(narrationProgress.current, activeSentenceIndex / sentences.length) : 0);
  const timelinePosition=timeline.positionAt(timelineValue);

  const updateNarrationProgress = useCallback((fraction: number) => {
    narrationProgress.current = fraction;
    const root = rootRef.current;
    const input = root?.querySelector<HTMLInputElement>(".course-lecture-timeline input");
    if (!root || !input) return;
    const value = activeTimelineSegment && slides.length > 1
      ? (activeIndex + Math.max(fraction, activeSentenceIndex / Math.max(1, sentences.length))) / slides.length
      : Math.max(fraction, activeSentenceIndex / Math.max(1, sentences.length));
    input.value = String(value);
    const position = timeline.positionAt(value);
    const segment = position && timeline.segments.find(item => item.slideId === position.slideId);
    input.setAttribute("aria-valuetext", `${segment?.title ?? active?.slide.title ?? "Lecture"}${position?.local.kind === "sentence" ? `, sentence ${position.local.index + 1}` : position?.local.kind === "clip-seconds" ? `, ${Math.floor(position.local.seconds)} seconds` : ""}`);
    const label = root.querySelector<HTMLElement>(".course-lecture-timeline-label");
    if (label && !hoveredTimeline) label.textContent = `${segment ? timeline.segments.indexOf(segment) + 1 : activeIndex + 1}. ${segment?.title ?? active?.slide.title ?? "Lecture"}${position?.local.kind === "sentence" ? ` · Sentence ${position.local.index + 1}` : ""}`;
    for (const marker of root.querySelectorAll<HTMLElement>(".course-lecture-timeline-segment")) {
      const start = Number(marker.dataset.start);
      const end = Number(marker.dataset.end);
      const fill = marker.querySelector<HTMLElement>("i");
      if (fill) fill.style.width = `${Math.max(0, Math.min(1, (value - start) / Math.max(Number.EPSILON, end - start))) * 100}%`;
    }
  }, [active?.slide.title, activeIndex, activeSentenceIndex, activeTimelineSegment, hoveredTimeline, sentences.length, slides.length, timeline]);

  useEffect(() => {
    if (active) onStateChange?.({ activeSlideId: active.slide.id, index: activeIndex, total: slides.length });
  }, [active?.slide.id, activeIndex, slides.length, onStateChange]);

  useEffect(() => {
    const update = () => setIsFullscreen(window.document.fullscreenElement === rootRef.current);
    window.addEventListener("fullscreenchange", update);
    return () => window.removeEventListener("fullscreenchange", update);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const top = root.getBoundingClientRect().top;
        const heading = root.querySelector<HTMLElement>(".course-slideshow-heading")?.getBoundingClientRect().height ?? 0;
        const controls = root.querySelector<HTMLElement>(".course-lecture-toolbar")?.getBoundingClientRect().height ?? 0;
        const available = Math.max(220, window.innerHeight - top - heading - controls - 48);
        setStageMaxHeight(current => current !== null && Math.abs(current - available) < 2 ? current : available);
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure, true); };
  }, []);

  useEffect(() => { if (transcriptRef.current) transcriptRef.current.scrollTop = 0; setActiveSentenceIndex(0); narrationProgress.current = 0; setActiveWordRange(null); }, [active?.slide.id]);
  useEffect(() => {
    if (!activeVideoObject) { setVideoPlaying(false); return; }
    setVideoPlaying(false);
    setVideoPlaybackCommand({ protocol: 1, type: "video-playback", applicationId: "video-player", operation: showCaptions ? "captions-on" : "captions-off", token: `${active?.slide.id}:captions:${++videoCommandSequence.current}` });
  }, [active?.slide.id, activeVideoObject?.id, showCaptions]);
  useEffect(() => { if (activeVideoObject) { setPlaybackRate(1); setPlaybackVolume(1); } }, [active?.slide.id, activeVideoObject?.id]);
  useEffect(() => {
    setActiveClipSeconds(null);
    setAppliedClipSeek(undefined);
    if (!activeVideoObject || !activeVideoResumeKey) return;
    const start = activeVideoObject.videoReference.startSeconds ?? 0;
    const end = activeVideoObject.videoReference.endSeconds;
    try {
      const saved = Number(window.localStorage.getItem(activeVideoResumeKey));
      if (Number.isFinite(saved) && saved > start && (end === undefined || saved < end)) {
        setActiveClipSeconds(saved);
        setAppliedClipSeek(saved);
      }
    } catch { /* Browser storage can be unavailable; chapter and transcript controls remain usable. */ }
  }, [active?.slide.id, activeVideoObject?.id, activeVideoResumeKey]);
  useEffect(() => () => {
    if (seekTimerRef.current !== null) window.clearTimeout(seekTimerRef.current);
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
  }, []);

  if (!presentation || !active) return <p className="source-missing">This presentation is not available in this course revision.</p>;
  const go = (next: number) => {
    const target = Math.max(0, Math.min(slides.length - 1, next));
    if (target !== activeIndex) {
      narrationProgress.current = 0;
      setManualSceneMode(false);
      activationRef.current = { slideId: slides[target]?.slide.id ?? "", token: activationRef.current.token + 1 };
      if (seekTimerRef.current !== null) window.clearTimeout(seekTimerRef.current);
      setActiveClipSeconds(null);
      setActiveVideoDuration(null);
      setAppliedClipSeek(undefined);
    }
    setActiveIndex(target);
  };
  const issueVideoCommand = (operation: Extract<HostToEmbedMessage, { type: "video-playback" }>['operation'], value?: number) => {
    if (!activeVideoObject) return;
    setVideoPlaybackCommand({ protocol: 1, type: "video-playback", applicationId: "video-player", operation, ...(value === undefined ? {} : { value }), token: `${active?.slide.id}:playback:${++videoCommandSequence.current}` });
  };
  const togglePlayback = () => {
    const playing = activeHasVideo ? !videoPlaying : playbackRef.current?.togglePlayback() ?? false;
    if (activeHasVideo) {
      setVideoPlaying(playing);
      issueVideoCommand(playing ? "play" : "pause");
    }
    setPlaybackFeedback(playing ? "pause" : "play");
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => setPlaybackFeedback(null), 700);
  };
  const toggleCaptions = () => {
    setShowCaptions(enabled => !enabled);
  };
  const formatTimelineTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
  const seekTimeline = (value: number) => {
    const position = timeline.positionAt(value);
    if (!position) return;
    const index = slides.findIndex(item => item.slide.id === position.slideId);
    if (index < 0) return;
    go(index);
    if (position.local.kind === "sentence") chooseSentence(position.local.index);
    else if (position.local.kind === "clip-seconds") {
      const seekToSeconds = position.local.seconds;
      setActiveClipSeconds(seekToSeconds);
      if (seekTimerRef.current !== null) window.clearTimeout(seekTimerRef.current);
      seekTimerRef.current = window.setTimeout(() => setAppliedClipSeek(seekToSeconds), 120);
    } else { if (seekTimerRef.current !== null) window.clearTimeout(seekTimerRef.current); setActiveClipSeconds(null); setAppliedClipSeek(undefined); }
  };
  const seekTimelinePointer = (clientX: number, container: HTMLElement) => {
    const bounds = container.querySelector("input")!.getBoundingClientRect(), width = Math.max(1, bounds.width);
    let value = Math.max(0, Math.min(1, (clientX - bounds.left) / width));
    const boundary = timeline.segments.slice(0, -1).map(segment => segment.end).find(point => Math.abs(clientX - (bounds.left + point * width)) <= 4);
    if (boundary !== undefined) value = boundary;
    seekTimeline(value);
  };
  const chooseSentence = (index: number) => { const target = Math.max(0, Math.min(sentences.length - 1, index)); setManualSceneMode(true); setActiveSentenceIndex(target); playbackRef.current?.seekSentence(target); };
  const skip = (delta: number) => {
    if (activeHasVideo) {
      const start = activeVideoObject?.videoReference.startSeconds ?? 0;
      const end = activeVideoObject?.videoReference.endSeconds ?? activeVideoDuration ?? Infinity;
      const target = Math.max(start, Math.min(end, (activeClipSeconds ?? start) + delta * 10));
      setActiveClipSeconds(target); setAppliedClipSeek(target);
    } else chooseSentence(activeSentenceIndex + delta);
  };
  const toggleFullscreen = async () => {
    const root = rootRef.current;
    if (!root) return;
    try {
      if (window.document.fullscreenElement === root) await window.document.exitFullscreen();
      else await root.requestFullscreen();
    } catch { /* The expanded view remains available through normal zoom when fullscreen is unavailable. */ }
  };
  const previousChapterButton = <button type="button" aria-label="Previous chapter" title="Previous chapter" disabled={activeIndex === 0} onClick={() => go(activeIndex - 1)}><SkipBack size={18}/></button>;
  const nextChapterButton = <button type="button" aria-label="Next chapter" title="Next chapter" disabled={activeIndex === slides.length - 1} onClick={() => go(activeIndex + 1)}><SkipForward size={18}/></button>;
  const volumeControl = <label className="lecture-narration-volume"><Volume2 size={17}/><span className="sr-only">Playback volume</span><input aria-label="Playback volume" type="range" min="0" max="1" step="0.05" value={playbackVolume} onChange={event => { const value = Number(event.target.value); setPlaybackVolume(value); if (activeHasVideo) issueVideoCommand("set-volume", value); }}/></label>;
  const rateControl = <label className="lecture-narration-rate"><span className="sr-only">Playback speed</span><select aria-label="Playback speed" value={playbackRate} onChange={event => { const value = Number(event.target.value); setPlaybackRate(value); if (activeHasVideo) issueVideoCommand("set-rate", value); }}>{LECTURE_PLAYBACK_RATES.map(value => <option key={value} value={value}>{value}×</option>)}</select></label>;
  const captionControl = (sentences.length > 0 || Boolean(activeVideoObject)) && <button className="course-lecture-caption-toggle" type="button" aria-label={showCaptions ? "Turn captions off" : "Turn captions on"} title={showCaptions ? "Turn captions off" : "Turn captions on"} aria-pressed={showCaptions} onClick={toggleCaptions}><span className="course-lecture-cc-icon" aria-hidden="true">CC</span></button>;
  const transcriptControl = <button type="button" className="course-lecture-transcript-toggle" aria-label={showTranscript ? "Hide transcript" : "Show transcript"} title={showTranscript ? "Hide transcript" : "Show transcript"} aria-expanded={showTranscript} onClick={() => setShowTranscript(value => !value)}><FileText size={17}/></button>;
  const fullscreenControl = <button type="button" className="course-lecture-fullscreen" aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"} title={isFullscreen ? "Exit fullscreen" : "Fullscreen"} onClick={() => void toggleFullscreen()}>{isFullscreen ? <Minimize2 size={18}/> : <Maximize2 size={18}/>}</button>;
  const renderControlGroups = (playControl: ReactNode, timeControl: ReactNode) => <>
    <div className="course-lecture-control-group course-lecture-control-group-primary">{previousChapterButton}<button type="button" aria-label={activeHasVideo ? "Back 10 seconds" : "Previous sentence"} onClick={() => skip(-1)}><RotateCcw size={20} aria-hidden="true"/></button>{playControl}<button type="button" aria-label={activeHasVideo ? "Forward 10 seconds" : "Next sentence"} onClick={() => skip(1)}><RotateCw size={20} aria-hidden="true"/></button>{nextChapterButton}{volumeControl}{timeControl}</div>
    <div className="course-lecture-control-group course-lecture-control-group-secondary">{rateControl}{captionControl}{transcriptControl}{fullscreenControl}</div>
  </>;

  return <section ref={rootRef} className="course-slideshow" aria-label={`${presentation.title} presentation`} tabIndex={0} onClick={event => { if ((event.target as Element).closest("button,select,input,textarea,a,summary,details,[role=slider],.course-slideshow-transcript,.course-lecture-timeline")) return; togglePlayback(); }} onKeyDown={event => {
    if (event.key === "Escape" && window.document.fullscreenElement === rootRef.current) { event.preventDefault(); void window.document.exitFullscreen().catch(() => {}); return; }
    const target = event.target;
    const isTextEntry = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || (target instanceof HTMLElement && target.isContentEditable);
    if (event.key.toLowerCase() === "k" && !isTextEntry) { event.preventDefault(); togglePlayback(); return; }
    if (event.code === "Space" && !isTextEntry && !(target instanceof HTMLButtonElement)) { event.preventDefault(); togglePlayback(); return; }
    if (isTextEntry || target instanceof HTMLButtonElement) return;
    if (event.key === "ArrowLeft") { event.preventDefault(); go(activeIndex - 1); }
    if (event.key === "ArrowRight") { event.preventDefault(); go(activeIndex + 1); }
    if (sentences.length && event.key === "ArrowDown") { event.preventDefault(); chooseSentence(activeSentenceIndex + 1); }
    if (sentences.length && event.key === "ArrowUp") { event.preventDefault(); chooseSentence(activeSentenceIndex - 1); }
  }}>
    <header className="course-slideshow-heading">
      <div><span>Lecture presentation{presentationVersion ? ` · revision ${presentationVersion}` : ""}</span><h3>{presentation.title}</h3></div>
      <div className="course-slideshow-chapter-picker">
        <label className="sr-only" htmlFor={`lecture-chapter-${presentation.id}`}>Choose chapter</label>
        <select id={`lecture-chapter-${presentation.id}`} aria-label="Choose chapter" value={activeIndex} onChange={event => go(Number(event.target.value))}>
          {slides.map(({ slide }, index) => <option key={slide.id} value={index}>{index + 1}. {slide.title}</option>)}
        </select>
        <span className="course-slideshow-count">{activeIndex + 1} / {slides.length}</span>
      </div>
    </header>
    <div className="course-slideshow-learning-layout" style={{ "--course-slide-max-height": `${stageMaxHeight ?? 680}px` } as CSSProperties}>
      <div className="course-slideshow-stage" aria-live="polite">
        {playbackFeedback && <div className="course-playback-feedback" aria-hidden="true">{playbackFeedback === "pause" ? <Pause size={34} fill="currentColor"/> : <Play size={34} fill="currentColor"/>}</div>}
        <svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid meet" role="img" aria-label={active.slide.title}>
          <defs>
            <marker id={`course-arrow-${presentation.id}-${active.slide.id}`} markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0 0L8 3L0 6Z" fill="context-stroke" /></marker>
            <marker id={`course-arrow-start-${presentation.id}-${active.slide.id}`} markerWidth="10" markerHeight="10" refX="0" refY="3" orient="auto-start-reverse"><path d="M8 0L0 3L8 6Z" fill="context-stroke" /></marker>
          </defs>
          <rect width="1280" height="720" fill={active.slide.background} />
          {orderSlideshowObjects(active.slide.objects).map(item => { const appCommand = item.type === "slide-application" && item.applicationId === "reaction-studio" ? reactionCommandFor(item.lineageId) : undefined; return <SlideObjectView key={item.type === "slide-application" ? `application-${item.lineageId}` : item.id} object={item.type === "slide-application" ? { ...item, config: sceneConfigs.get(item.lineageId) ?? item.config } : item} asset={presentation.assets.find(asset => asset.id === ("assetId" in item ? item.assetId : ""))} allowEmbeddedInteraction={false} passivePresentation instantApplicationTransitions={manualSceneMode} videoSeekTarget={item.type === "slide-video" && item.id === activeVideoObject?.id ? appliedClipSeek : undefined} videoPlaybackCommand={item.type === "slide-video" && item.id === activeVideoObject?.id ? videoPlaybackCommand : undefined} onMediaPosition={(objectId,position,duration) => { if (item.type !== "slide-video" || item.id !== objectId || activeVideoObject?.id !== objectId || activationRef.current.token !== activeActivationToken) return; setActiveClipSeconds(position); if (duration !== null) setActiveVideoDuration(duration); if (duration !== null && activeVideoResumeKey) { try { window.localStorage.setItem(activeVideoResumeKey, String(position)); } catch { /* Playback continues without local resume storage. */ } } }} reactionCommand={appCommand} parentApplicationPermissions={applicationPermissions} onApplicationState={onApplicationStateChange} onApplicationComplete={(objectId, result) => { if (item.type === "slide-video" && item.id === objectId && activationRef.current.token === activeActivationToken) go(activeIndex + 1); if (item.type === "slide-application" && item.id === objectId && appCommand?.operation !== "reset" && (result as { token?: string } | undefined)?.token === appCommand?.token && activationRef.current.token === activeActivationToken) { /* Completion is accepted only for this cue activation. */ } }} />; })}
        </svg>
        {showCaptions && sentences[activeSentenceIndex] && <div className="course-slideshow-caption" aria-live="off">{sentences[activeSentenceIndex]!.captionText ?? sentences[activeSentenceIndex]!.text}</div>}
      </div>
      {showTranscript && <section ref={transcriptRef} key={active.slide.id} className="course-slideshow-transcript" aria-label={`Transcript for ${active.slide.title}`} tabIndex={0}>
        <h4>{active.slide.title} · Instructional script</h4>
        {sentences.length ? <ol className="course-slideshow-sentences" aria-label="Lecture sentences">{sentences.map((sentence, index) => { const start = sentenceStarts[index] ?? 0, localStart = Math.max(0, (canHighlightNarrationWords ? activeWordRange?.start ?? -1 : -1) - start), localEnd = Math.min(sentence.text.length, (canHighlightNarrationWords ? activeWordRange?.end ?? -1 : -1) - start); return <li key={sentence.id}><button type="button" aria-current={activeSentenceIndex === index ? "step" : undefined} onClick={() => chooseSentence(index)}>{canHighlightNarrationWords && activeWordRange && index === activeSentenceIndex && localStart < localEnd ? <>{sentence.text.slice(0, localStart)}<mark>{sentence.text.slice(localStart, localEnd)}</mark>{sentence.text.slice(localEnd)}</> : sentence.text}</button></li>; })}</ol> : <p className="course-slideshow-no-script">No instructional script is available for this slide.</p>}
      </section>}
    <div className="course-lecture-toolbar" role="group" aria-label="Lecture playback controls">
      <div className="course-lecture-timeline" onPointerMove={event => { const bounds = event.currentTarget.querySelector("input")!.getBoundingClientRect(); const position = timeline.positionAt((event.clientX - bounds.left) / Math.max(1, bounds.width)); const segment = position ? timeline.segments.find(item => item.slideId === position.slideId) : undefined; const timestamp = segment?.durationSeconds && position?.local.kind === "clip-seconds" ? ` · ${formatTimelineTime(position.local.seconds)}` : ""; setHoveredTimeline(position ? `${segment?.title ?? active.slide.title}${timestamp}` : null); }} onPointerUp={event => seekTimelinePointer(event.clientX, event.currentTarget)} onClick={event => seekTimelinePointer(event.clientX, event.currentTarget)} onPointerLeave={() => setHoveredTimeline(null)}>
        <span className="sr-only">Lecture position</span>
        <div className="course-lecture-timeline-track" aria-hidden="true">{timeline.segments.map(segment => <span key={segment.slideId} className="course-lecture-timeline-segment" data-start={segment.start} data-end={segment.end} data-active={segment.slideId === active.slide.id || undefined} style={{ left: `${segment.start * 100}%`, width: `${(segment.end - segment.start) * 100}%` }}><i style={{ width: `${Math.max(0, Math.min(1, (timelineValue - segment.start) / Math.max(Number.EPSILON, segment.end - segment.start))) * 100}%` }} /></span>)}</div>
        <input aria-label="Lecture position" aria-valuetext={`${timelinePosition ? timeline.segments.find(segment => segment.slideId === timelinePosition.slideId)?.title ?? active.slide.title : active.slide.title}${timelinePosition?.local.kind === "sentence" ? `, sentence ${timelinePosition.local.index + 1}` : timelinePosition?.local.kind === "clip-seconds" ? `, ${Math.floor(timelinePosition.local.seconds)} seconds` : ""}`} type="range" min="0" max="1" step="0.001" value={timelineValue} onChange={event => seekTimeline(Number(event.target.value))} />
        <span aria-live="polite" className="course-lecture-timeline-label">{hoveredTimeline ?? `${activeIndex + 1}. ${active.slide.title}${timelinePosition?.local.kind === "sentence" ? ` · Sentence ${timelinePosition.local.index + 1}` : timelinePosition?.local.kind === "clip-seconds" && timeline.axis === "time" ? ` · ${formatTimelineTime(timelinePosition.local.seconds)}` : ""}`}</span>
      </div>
      <nav className="course-slideshow-controls" aria-label="Lecture transport">
        {activeHasVideo ? renderControlGroups(
          <button type="button" className="lecture-narration-play" aria-label={videoPlaying ? "Pause lecture" : "Play lecture"} aria-pressed={videoPlaying} onClick={togglePlayback}>{videoPlaying ? <Pause size={18}/> : <Play size={18}/>}</button>,
          activeVideoDuration !== null && activeClipSeconds !== null ? <span className="lecture-narration-time" aria-live="off">{formatTimelineTime(activeClipSeconds)} / {formatTimelineTime(activeVideoDuration)}</span> : null,
        ) : <LectureNarrationControls ref={playbackRef} slideId={active.slide.id} script={narrationScript} upcomingSegments={upcomingNarrationSegments} hasNext={activeIndex < slides.length - 1} onNext={() => go(activeIndex + 1)} onSentenceChange={index => { setManualSceneMode(false); setActiveSentenceIndex(index); }} sentenceStarts={sentenceStarts} onProgress={updateNarrationProgress} onWordRangeChange={canHighlightNarrationWords ? setActiveWordRange : () => setActiveWordRange(null)} rate={playbackRate} volume={playbackVolume} renderControls={({ play, time }) => renderControlGroups(play, time)} />}
      </nav>
    </div>
    </div>
  </section>;
}
