"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { createChemistryDemoLecture } from "../Slideshow/chemistryDemoLecture";
import { orderSlideshowObjects } from "../Slideshow/slideshowModel";
import SlideObjectView from "../Slideshow/SlideObjectView";
import "../Slideshow/slideshow.css";

const COURSE_PRESENTATION_REF = "chemistry-atomic-structure-demo";

export default function CourseSlideshowBlock({ presentationRef, slideIndices }: { presentationRef?: string; slideIndices?: number[] }) {
  const document = useMemo(() => presentationRef === COURSE_PRESENTATION_REF ? createChemistryDemoLecture() : null, [presentationRef]);
  const slides = useMemo(() => {
    if (!document) return [];
    return Array.isArray(slideIndices) && slideIndices.length
      ? slideIndices.map(index => document.slides[index]).filter((slide): slide is NonNullable<typeof slide> => Boolean(slide))
      : document.slides;
  }, [document, slideIndices]);
  const [activeIndex, setActiveIndex] = useState(0);
  const active = slides[activeIndex];
  if (!document || !active) return <p className="source-missing">This presentation is not available in this course revision.</p>;

  return <section className="course-slideshow" aria-label="Course slideshow">
    <div className="course-slideshow-stage">
      <svg viewBox="0 0 1280 720" role="img" aria-label={active.title}>
        <defs><marker id={`course-arrow-${active.id}`} markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0 0L8 3L0 6Z" fill="context-stroke" /></marker></defs>
        <rect width="1280" height="720" fill={active.background} />
        {orderSlideshowObjects(active.objects).map(item => <SlideObjectView key={item.id} object={item} asset={document.assets.find(asset => asset.id === ("assetId" in item ? item.assetId : ""))} thumbnail />)}
      </svg>
    </div>
    <div className="course-slideshow-controls"><span>{active.title} · {activeIndex + 1} of {slides.length}</span><div><button type="button" aria-label="Previous slide" disabled={activeIndex === 0} onClick={() => setActiveIndex(index => Math.max(0, index - 1))}><ArrowLeft size={17}/></button><button type="button" aria-label="Next slide" disabled={activeIndex === slides.length - 1} onClick={() => setActiveIndex(index => Math.min(slides.length - 1, index + 1))}><ArrowRight size={17}/></button></div></div>
  </section>;
}
