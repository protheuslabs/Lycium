"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft, ArrowRight, FileText, Maximize2, Minimize2, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import { createChemistryDemoLecture } from "../Slideshow/chemistryDemoLecture";
import { orderSlideshowObjects, parseSlideshow } from "../Slideshow/slideshowModel";
import { legacyLectureSentences, resolveLectureApplicationConfig } from "../Slideshow/lectureScene";
import SlideObjectView from "../Slideshow/SlideObjectView";
import QuickToolsLauncher from "../Utilities/QuickToolsLauncher";
import type { SlideshowDocument, SlideshowSlide } from "../Slideshow/slideshowModel";
import { buildLectureTimeline } from "../Slideshow/lectureTimeline";
import type { EmbedPermissions } from "../Embedding/embedProtocol";
import { getPublishedEducationalArtifact } from "../../runtime/supabaseEducationalArtifactRepository";
import LectureNarrationControls from "./LectureNarrationControls";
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

export default function CourseSlideshowBlock({ presentationRef, presentationVersion, presentationDocument, slideIndices, utilityInitialInput, interactiveApplications = true, applicationPermissions, onStateChange, onApplicationStateChange }: {
  presentationRef?: string;
  presentationVersion?: number;
  presentationDocument?: unknown;
  slideIndices?: number[];
  utilityInitialInput?: string;
  interactiveApplications?: boolean;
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
  const [showTranscript, setShowTranscript] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [stageMaxHeight, setStageMaxHeight] = useState<number | null>(null);
  const [activeSentenceIndex, setActiveSentenceIndex] = useState(0);
  const [activeClipSeconds, setActiveClipSeconds] = useState<number | null>(null);
  const [activeVideoDuration, setActiveVideoDuration] = useState<number | null>(null);
  const [appliedClipSeek, setAppliedClipSeek] = useState<number | undefined>();
  const [exploring, setExploring] = useState(false);
  const [exploreResetVersion, setExploreResetVersion] = useState(0);
  const seekTimerRef = useRef<number | null>(null);
  const [manualSceneMode, setManualSceneMode] = useState(false);
  const [showCaptions, setShowCaptions] = useState(false);
  const [activeWordRange, setActiveWordRange] = useState<{ start: number; end: number } | null>(null);
  const [hoveredTimeline, setHoveredTimeline] = useState<string | null>(null);
  const rootRef = useRef<HTMLElement>(null);
  const transcriptRef = useRef<HTMLElement>(null);
  const active = slides[activeIndex];
  const activeHasVideo = active?.slide.objects.some(object => object.type === "slide-video") ?? false;
  const activeVideoObject = active?.slide.objects.find((object): object is Extract<typeof object, { type: "slide-video" }> => object.type === "slide-video");
  const activeVideoResumeKey = active && activeVideoObject ? videoResumeKey(presentation ?? createChemistryDemoLecture(), active.slide, activeVideoObject.videoReference, presentationRef, presentationVersion) : undefined;
  const canExplore = Boolean(interactiveApplications && applicationPermissions?.allowInteraction !== false && active?.slide.objects.some(object => object.type === "slide-application" && object.interactionMode === "interactive" && object.permissions.allowInteraction));
  const activationRef = useRef({ slideId: active?.slide.id ?? "", token: 0 });
  const activeActivationToken = activationRef.current.token;
  const sentences = useMemo(() => active ? (active.slide.lecture?.sentences ?? legacyLectureSentences(active.slide.notes)) : [], [active?.slide.id, active?.slide.notes, active?.slide.lecture]);
  const sentenceStarts = useMemo(() => sentences.map((_, index) => sentences.slice(0, index).reduce((offset, sentence) => offset + sentence.text.length, 0)), [sentences]);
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
    : slides.length > 1 ? (activeIndex + (sentences.length ? activeSentenceIndex / sentences.length : 0)) / slides.length : (sentences.length ? activeSentenceIndex / sentences.length : 0);
  const timelinePosition=timeline.positionAt(timelineValue);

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

  useEffect(() => { if (transcriptRef.current) transcriptRef.current.scrollTop = 0; setActiveSentenceIndex(0); setActiveWordRange(null); }, [active?.slide.id]);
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
  useEffect(() => { if (exploring) { setExploring(false); setExploreResetVersion(version => version + 1); } }, [active?.slide.id]);
  useEffect(() => () => { if (seekTimerRef.current !== null) window.clearTimeout(seekTimerRef.current); }, []);

  if (!presentation || !active) return <p className="source-missing">This presentation is not available in this course revision.</p>;
  const go = (next: number) => {
    const target = Math.max(0, Math.min(slides.length - 1, next));
    if (target !== activeIndex) {
      activationRef.current = { slideId: slides[target]?.slide.id ?? "", token: activationRef.current.token + 1 };
      if (exploring) { setExploring(false); setExploreResetVersion(version => version + 1); }
      if (seekTimerRef.current !== null) window.clearTimeout(seekTimerRef.current);
      setActiveClipSeconds(null);
      setActiveVideoDuration(null);
      setAppliedClipSeek(undefined);
    }
    setActiveIndex(target);
  };
  const seekVideoBy = (delta: number) => {
    if (!activeVideoObject) return;
    const reference = activeVideoObject.videoReference;
    const start = reference.startSeconds ?? 0;
    const end = reference.mode === "excerpt" ? reference.endSeconds : activeVideoDuration ?? undefined;
    const position = Math.max(start, Math.min(end ?? Number.MAX_SAFE_INTEGER, (activeClipSeconds ?? start) + delta));
    setActiveClipSeconds(position);
    setAppliedClipSeek(position);
  };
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
  const chooseSentence = (index: number) => { setManualSceneMode(true); setActiveSentenceIndex(Math.max(0, Math.min(sentences.length - 1, index))); };
  const toggleFullscreen = async () => {
    const root = rootRef.current;
    if (!root) return;
    try {
      if (window.document.fullscreenElement === root) await window.document.exitFullscreen();
      else await root.requestFullscreen();
    } catch { /* The expanded view remains available through normal zoom when fullscreen is unavailable. */ }
  };

  return <section ref={rootRef} className="course-slideshow" aria-label={`${presentation.title} presentation`} tabIndex={0} onKeyDown={event => {
    if (event.key === "Escape" && window.document.fullscreenElement === rootRef.current) { event.preventDefault(); void window.document.exitFullscreen().catch(() => {}); return; }
    if (event.target instanceof HTMLSelectElement || event.target instanceof HTMLButtonElement || event.target instanceof HTMLInputElement || (event.target instanceof HTMLElement && event.target.isContentEditable)) return;
    if (event.key === "ArrowLeft") { event.preventDefault(); go(activeIndex - 1); }
    if (event.key === "ArrowRight") { event.preventDefault(); go(activeIndex + 1); }
    if (manualSceneMode && (event.key === "ArrowDown" || event.key === " ")) { event.preventDefault(); chooseSentence(activeSentenceIndex + 1); }
    if (manualSceneMode && event.key === "ArrowUp") { event.preventDefault(); chooseSentence(activeSentenceIndex - 1); }
  }}>
    <header className="course-slideshow-heading">
      <div><span>Lecture presentation{presentationVersion ? ` · revision ${presentationVersion}` : ""}</span><h3>{presentation.title}</h3></div>
      <button type="button" aria-label={isFullscreen ? "Exit expanded presentation" : "Expand presentation"} title={isFullscreen ? "Exit expanded presentation" : "Expand presentation"} onClick={() => void toggleFullscreen()}>{isFullscreen ? <Minimize2 size={18}/> : <Maximize2 size={18}/>}</button>
    </header>
    <div className="course-slideshow-learning-layout" style={{ "--course-slide-max-height": `${stageMaxHeight ?? 680}px` } as CSSProperties}>
      <div className="course-slideshow-stage" aria-live="polite">
        <svg viewBox="0 0 1280 720" role="img" aria-label={active.slide.title}>
          <defs>
            <marker id={`course-arrow-${presentation.id}-${active.slide.id}`} markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0 0L8 3L0 6Z" fill="context-stroke" /></marker>
            <marker id={`course-arrow-start-${presentation.id}-${active.slide.id}`} markerWidth="10" markerHeight="10" refX="0" refY="3" orient="auto-start-reverse"><path d="M8 0L0 3L8 6Z" fill="context-stroke" /></marker>
          </defs>
          <rect width="1280" height="720" fill={active.slide.background} />
          {orderSlideshowObjects(active.slide.objects).map(item => { const appCommand = item.type === "slide-application" && item.applicationId === "reaction-studio" ? reactionCommandFor(item.lineageId) : undefined; return <SlideObjectView key={item.type === "slide-application" ? `application-${item.lineageId}-${exploreResetVersion}` : item.id} object={item.type === "slide-application" ? { ...item, config: sceneConfigs.get(item.lineageId) ?? item.config } : item} asset={presentation.assets.find(asset => asset.id === ("assetId" in item ? item.assetId : ""))} allowEmbeddedInteraction={interactiveApplications} passivePresentation={!exploring} instantApplicationTransitions={manualSceneMode} videoSeekTarget={item.type === "slide-video" && item.id === activeVideoObject?.id ? appliedClipSeek : undefined} onMediaPosition={(objectId,position,duration) => { if (item.type !== "slide-video" || item.id !== objectId || activeVideoObject?.id !== objectId || activationRef.current.token !== activeActivationToken) return; setActiveClipSeconds(position); if (duration !== null) setActiveVideoDuration(duration); if (duration !== null && activeVideoResumeKey) { try { window.localStorage.setItem(activeVideoResumeKey, String(position)); } catch { /* Playback continues without local resume storage. */ } } }} reactionCommand={appCommand} parentApplicationPermissions={applicationPermissions} onApplicationState={onApplicationStateChange} onApplicationComplete={(objectId, result) => { if (item.type === "slide-video" && item.id === objectId && activationRef.current.token === activeActivationToken) go(activeIndex + 1); if (item.type === "slide-application" && item.id === objectId && appCommand?.operation !== "reset" && (result as { token?: string } | undefined)?.token === appCommand?.token && activationRef.current.token === activeActivationToken) { /* Completion is accepted only for this cue activation. */ } }} />; })}
        </svg>
        {showCaptions && sentences[activeSentenceIndex] && <div className="course-slideshow-caption" aria-live="off">{sentences[activeSentenceIndex]!.text}</div>}
      </div>
      {showTranscript && <section ref={transcriptRef} key={active.slide.id} className="course-slideshow-transcript" aria-label={`Transcript for ${active.slide.title}`} tabIndex={0}>
        <h4>{active.slide.title} · Instructional script</h4>
        {sentences.length ? <ol className="course-slideshow-sentences" aria-label="Lecture sentences">{sentences.map((sentence, index) => { const start = sentenceStarts[index] ?? 0, localStart = Math.max(0, (activeWordRange?.start ?? -1) - start), localEnd = Math.min(sentence.text.length, (activeWordRange?.end ?? -1) - start); return <li key={sentence.id}><button type="button" aria-current={activeSentenceIndex === index ? "step" : undefined} onClick={() => chooseSentence(index)}>{activeWordRange && index === activeSentenceIndex && localStart < localEnd ? <>{sentence.text.slice(0, localStart)}<mark>{sentence.text.slice(localStart, localEnd)}</mark>{sentence.text.slice(localEnd)}</> : sentence.text}</button></li>; })}</ol> : <p className="course-slideshow-no-script">No instructional script is available for this slide.</p>}
      </section>}
    </div>
    <div className="course-lecture-toolbar" role="group" aria-label="Lecture playback controls"><nav className="course-slideshow-controls" aria-label="Lecture slide navigation">
      <div className="course-lecture-timeline" onPointerMove={event => { const bounds = event.currentTarget.querySelector("input")!.getBoundingClientRect(); const position = timeline.positionAt((event.clientX - bounds.left) / Math.max(1, bounds.width)); setHoveredTimeline(position ? timeline.segments.find(segment => segment.slideId === position.slideId)?.title ?? null : null); }} onPointerUp={event => seekTimelinePointer(event.clientX, event.currentTarget)} onClick={event => seekTimelinePointer(event.clientX, event.currentTarget)} onPointerLeave={() => setHoveredTimeline(null)}>
        <span className="sr-only">Lecture position</span>
        <div className="course-lecture-timeline-track" aria-hidden="true">{timeline.segments.map(segment => <span key={segment.slideId} className="course-lecture-timeline-segment" data-active={segment.slideId === active.slide.id || undefined} style={{ left: `${segment.start * 100}%`, width: `${(segment.end - segment.start) * 100}%` }}><i style={{ width: `${Math.max(0, Math.min(1, (timelineValue - segment.start) / Math.max(Number.EPSILON, segment.end - segment.start))) * 100}%` }} /></span>)}</div>
        <input aria-label="Lecture position" aria-valuetext={`${timelinePosition ? timeline.segments.find(segment => segment.slideId === timelinePosition.slideId)?.title ?? active.slide.title : active.slide.title}${timelinePosition?.local.kind === "sentence" ? `, sentence ${timelinePosition.local.index + 1}` : timelinePosition?.local.kind === "clip-seconds" ? `, ${Math.floor(timelinePosition.local.seconds)} seconds` : ""}`} type="range" min="0" max="1" step="0.001" value={timelineValue} onChange={event => seekTimeline(Number(event.target.value))} />
        <span aria-live="polite">{hoveredTimeline ? `${hoveredTimeline} · ` : ""}{timelinePosition?.local.kind==="clip-seconds" ? `${Math.floor(timelinePosition.local.seconds)}s` : `${activeIndex+1}. ${active.slide.title}`}</span>
      </div>
      <button type="button" aria-label="Previous slide" disabled={activeIndex === 0} onClick={() => go(activeIndex - 1)}><ArrowLeft size={17}/><span>Previous</span></button>
      {activeHasVideo && <><button type="button" aria-label="Skip back 10 seconds" title="Skip back 10 seconds" onClick={() => seekVideoBy(-10)}><SkipBack size={16}/><span>10s</span></button><button type="button" aria-label="Skip forward 10 seconds" title="Skip forward 10 seconds" onClick={() => seekVideoBy(10)}><SkipForward size={16}/><span>10s</span></button></>}
      <label><span className="sr-only">Choose slide</span><select aria-label="Choose slide" value={activeIndex} onChange={event => go(Number(event.target.value))}>{slides.map(({ slide }, index) => <option key={slide.id} value={index}>{index + 1}. {slide.title}</option>)}</select></label>
      <span className="course-slideshow-count">{activeIndex + 1} / {slides.length}</span>
      <button type="button" aria-label="Restart presentation" title="Restart presentation" onClick={() => go(0)}><RotateCcw size={16}/><span>Restart</span></button>
      {canExplore && <button type="button" aria-pressed={exploring} onClick={() => { if (exploring) { setExploring(false); setExploreResetVersion(version => version + 1); } else setExploring(true); }}>{exploring ? "Resume lecture" : "Explore scene"}</button>}
      {sentences.length > 0 && <><button type="button" aria-pressed={manualSceneMode} onClick={() => setManualSceneMode(value => !value)}>{manualSceneMode ? "Manual scene" : "Follow script"}</button><button type="button" aria-label="Previous sentence" disabled={!manualSceneMode || activeSentenceIndex === 0} onClick={() => chooseSentence(activeSentenceIndex - 1)}>Sentence −</button><span className="course-slideshow-count">{activeSentenceIndex + 1} / {sentences.length} sentences</span><button type="button" aria-label="Next sentence" disabled={!manualSceneMode || activeSentenceIndex >= sentences.length - 1} onClick={() => chooseSentence(activeSentenceIndex + 1)}>Sentence +</button></>}
      {sentences.length > 0 && <button type="button" aria-pressed={showCaptions} onClick={() => setShowCaptions(value => !value)}>{showCaptions ? "Hide captions" : "Captions"}</button>}
      <QuickToolsLauncher className="course-lecture-quick-tools" initialInput={utilityInitialInput} recommendations={utilityInitialInput ? ["scientific-calculator"] : []} />
      <button type="button" aria-label={showTranscript ? "Hide transcript" : "Show transcript"} aria-expanded={showTranscript} onClick={() => setShowTranscript(value => !value)}><FileText size={16}/><span>{showTranscript ? "Hide transcript" : "Transcript"}</span></button>
      <button type="button" aria-label="Next slide" disabled={activeIndex === slides.length - 1} onClick={() => go(activeIndex + 1)}><span>Next</span><ArrowRight size={17}/></button>
    </nav>
    {activeHasVideo ? <p className="course-lecture-video-audio-note" role="status">Use the video player controls for this chapter. Script narration is disabled to prevent simultaneous audio.</p> : <LectureNarrationControls
      slideId={active.slide.id}
      script={active.slide.notes}
      suspended={exploring}
      hasPrevious={activeIndex > 0}
      hasNext={activeIndex < slides.length - 1}
      onPrevious={() => go(activeIndex - 1)}
      onNext={() => go(activeIndex + 1)}
      onSentenceChange={index => { if (!manualSceneMode) setActiveSentenceIndex(index); }}
      sentenceStarts={sentenceStarts}
      onWordRangeChange={setActiveWordRange}
    />}</div>
  </section>;
}
