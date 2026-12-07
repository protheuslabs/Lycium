export type LectureTimelinePosition = { slideId: string; local: { kind: "sentence"; index: number } | { kind: "clip-seconds"; seconds: number } | { kind: "slide" } };
export type LectureTimelineSegment = { slideId: string; title: string; start: number; end: number; sentenceCount: number; durationSeconds?: number; clipSeconds?: number; clipStartSeconds?: number };
export type TimelineSlide = { id: string; title: string; sentenceCount: number; durationSeconds?: number; clipSeconds?: number; clipStartSeconds?: number };

/** Uses a position axis unless every segment has real duration metadata. */
export function buildLectureTimeline(slides: TimelineSlide[]) {
  const timed = slides.length > 0 && slides.every(slide => Number.isFinite(slide.durationSeconds ?? slide.clipSeconds) && (slide.durationSeconds ?? slide.clipSeconds ?? 0) > 0);
  const total = timed ? slides.reduce((sum, slide) => sum + (slide.durationSeconds ?? slide.clipSeconds ?? 0), 0) : slides.length;
  let cursor = 0;
  const segments = slides.map(slide => {
    const durationSeconds = slide.durationSeconds ?? slide.clipSeconds;
    const width = timed ? (durationSeconds ?? 0) / total : slides.length ? 1 / slides.length : 0;
    const segment = { slideId: slide.id, title: slide.title, start: cursor, end: cursor + width, sentenceCount: Math.max(0, Math.floor(slide.sentenceCount)), ...(timed ? { durationSeconds } : {}), ...(slide.clipSeconds !== undefined ? { clipSeconds: slide.clipSeconds, clipStartSeconds: Math.max(0, slide.clipStartSeconds ?? 0) } : {}) };
    cursor += width;
    return segment;
  });
  return { axis: timed ? "time" as const : "position" as const, segments, positionAt(progress: number): LectureTimelinePosition | null {
    if (!segments.length) return null;
    const value = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
    const segment = segments.find((item, index) => value < item.end || index === segments.length - 1)!;
    const localProgress = segment.end === segment.start ? 0 : Math.max(0, Math.min(1, (value - segment.start) / (segment.end - segment.start)));
    if (segment.clipSeconds !== undefined) return { slideId: segment.slideId, local: { kind: "clip-seconds", seconds: segment.clipStartSeconds! + localProgress * segment.clipSeconds } };
    if (segment.durationSeconds !== undefined) return { slideId: segment.slideId, local: { kind: "clip-seconds", seconds: localProgress * segment.durationSeconds } };
    if (!segment.sentenceCount) return { slideId: segment.slideId, local: { kind: "slide" } };
    return { slideId: segment.slideId, local: { kind: "sentence", index: Math.min(segment.sentenceCount - 1, Math.floor(localProgress * segment.sentenceCount)) } };
  } };
}
