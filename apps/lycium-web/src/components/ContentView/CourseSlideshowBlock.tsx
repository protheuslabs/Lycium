"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft, ArrowRight, FileText, Maximize2, Minimize2, RotateCcw } from "lucide-react";
import { createChemistryDemoLecture } from "../Slideshow/chemistryDemoLecture";
import { orderSlideshowObjects, parseSlideshow } from "../Slideshow/slideshowModel";
import { legacyLectureSentences, resolveLectureApplicationConfig } from "../Slideshow/lectureScene";
import SlideObjectView from "../Slideshow/SlideObjectView";
import QuickToolsLauncher from "../Utilities/QuickToolsLauncher";
import type { SlideshowDocument, SlideshowSlide } from "../Slideshow/slideshowModel";
import type { EmbedPermissions } from "../Embedding/embedProtocol";
import { getPublishedEducationalArtifact } from "../../runtime/supabaseEducationalArtifactRepository";
import LectureNarrationControls from "./LectureNarrationControls";
import "../Slideshow/slideshow.css";

const LEGACY_CHEMISTRY_PRESENTATION = "chemistry-atomic-structure-demo";
type PresentationSlide = { slide: SlideshowSlide; sourceIndex: number };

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
  const [manualSceneMode, setManualSceneMode] = useState(false);
  const [showCaptions, setShowCaptions] = useState(false);
  const [activeWordRange, setActiveWordRange] = useState<{ start: number; end: number } | null>(null);
  const rootRef = useRef<HTMLElement>(null);
  const transcriptRef = useRef<HTMLElement>(null);
  const active = slides[activeIndex];
  const sentences = useMemo(() => active ? (active.slide.lecture?.sentences ?? legacyLectureSentences(active.slide.notes)) : [], [active?.slide.id, active?.slide.notes, active?.slide.lecture]);
  const sentenceStarts = useMemo(() => { let offset = 0; return sentences.map(sentence => { const start = offset; offset += sentence.text.length; return start; }); }, [sentences]);
  const sceneConfigs = useMemo(() => active ? resolveLectureApplicationConfig(active.slide, activeSentenceIndex) : new Map(), [active?.slide.id, activeSentenceIndex]);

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
        const controls = root.querySelector<HTMLElement>(".course-slideshow-controls")?.getBoundingClientRect().height ?? 0;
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

  if (!presentation || !active) return <p className="source-missing">This presentation is not available in this course revision.</p>;
  const go = (next: number) => setActiveIndex(Math.max(0, Math.min(slides.length - 1, next)));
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
    if (event.target instanceof HTMLSelectElement || event.target instanceof HTMLButtonElement) return;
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
          {orderSlideshowObjects(active.slide.objects).map(item => <SlideObjectView key={item.type === "slide-application" ? `application-${item.lineageId}` : item.id} object={item.type === "slide-application" ? { ...item, config: sceneConfigs.get(item.lineageId) ?? item.config } : item} asset={presentation.assets.find(asset => asset.id === ("assetId" in item ? item.assetId : ""))} allowEmbeddedInteraction={interactiveApplications} passivePresentation instantApplicationTransitions={manualSceneMode} parentApplicationPermissions={applicationPermissions} onApplicationState={onApplicationStateChange} />)}
        </svg>
        {showCaptions && sentences[activeSentenceIndex] && <div className="course-slideshow-caption" aria-live="off">{sentences[activeSentenceIndex]!.text}</div>}
      </div>
      {showTranscript && <section ref={transcriptRef} key={active.slide.id} className="course-slideshow-transcript" aria-label={`Transcript for ${active.slide.title}`} tabIndex={0}>
        <h4>{active.slide.title} · Instructional script</h4>
        {sentences.length ? <ol className="course-slideshow-sentences" aria-label="Lecture sentences">{sentences.map((sentence, index) => { const start = sentenceStarts[index] ?? 0, localStart = Math.max(0, (activeWordRange?.start ?? -1) - start), localEnd = Math.min(sentence.text.length, (activeWordRange?.end ?? -1) - start); return <li key={sentence.id}><button type="button" aria-current={activeSentenceIndex === index ? "step" : undefined} onClick={() => chooseSentence(index)}>{activeWordRange && index === activeSentenceIndex && localStart < localEnd ? <>{sentence.text.slice(0, localStart)}<mark>{sentence.text.slice(localStart, localEnd)}</mark>{sentence.text.slice(localEnd)}</> : sentence.text}</button></li>; })}</ol> : <p className="course-slideshow-no-script">No instructional script is available for this slide.</p>}
      </section>}
    </div>
    <nav className="course-slideshow-controls" aria-label="Lecture slide navigation">
      <button type="button" aria-label="Previous slide" disabled={activeIndex === 0} onClick={() => go(activeIndex - 1)}><ArrowLeft size={17}/><span>Previous</span></button>
      <label><span className="sr-only">Choose slide</span><select aria-label="Choose slide" value={activeIndex} onChange={event => go(Number(event.target.value))}>{slides.map(({ slide }, index) => <option key={slide.id} value={index}>{index + 1}. {slide.title}</option>)}</select></label>
      <span className="course-slideshow-count">{activeIndex + 1} / {slides.length}</span>
      <button type="button" aria-label="Restart presentation" title="Restart presentation" onClick={() => go(0)}><RotateCcw size={16}/><span>Restart</span></button>
      {sentences.length > 0 && <><button type="button" aria-pressed={manualSceneMode} onClick={() => setManualSceneMode(value => !value)}>{manualSceneMode ? "Manual scene" : "Follow script"}</button><button type="button" aria-label="Previous sentence" disabled={!manualSceneMode || activeSentenceIndex === 0} onClick={() => chooseSentence(activeSentenceIndex - 1)}>Sentence −</button><span className="course-slideshow-count">{activeSentenceIndex + 1} / {sentences.length} sentences</span><button type="button" aria-label="Next sentence" disabled={!manualSceneMode || activeSentenceIndex >= sentences.length - 1} onClick={() => chooseSentence(activeSentenceIndex + 1)}>Sentence +</button></>}
      {sentences.length > 0 && <button type="button" aria-pressed={showCaptions} onClick={() => setShowCaptions(value => !value)}>{showCaptions ? "Hide captions" : "Captions"}</button>}
      <QuickToolsLauncher className="course-lecture-quick-tools" initialInput={utilityInitialInput} recommendations={utilityInitialInput ? ["scientific-calculator"] : []} />
      <button type="button" aria-label={showTranscript ? "Hide transcript" : "Show transcript"} aria-expanded={showTranscript} onClick={() => setShowTranscript(value => !value)}><FileText size={16}/><span>{showTranscript ? "Hide transcript" : "Transcript"}</span></button>
      <button type="button" aria-label="Next slide" disabled={activeIndex === slides.length - 1} onClick={() => go(activeIndex + 1)}><span>Next</span><ArrowRight size={17}/></button>
    </nav>
    <LectureNarrationControls
      slideId={active.slide.id}
      script={active.slide.notes}
      hasPrevious={activeIndex > 0}
      hasNext={activeIndex < slides.length - 1}
      onPrevious={() => go(activeIndex - 1)}
      onNext={() => go(activeIndex + 1)}
      onSentenceChange={index => { if (!manualSceneMode) setActiveSentenceIndex(index); }}
      sentenceStarts={sentenceStarts}
      onWordRangeChange={setActiveWordRange}
    />
  </section>;
}
