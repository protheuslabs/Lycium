import { describe, expect, it } from "vitest";
import { buildLectureTimeline } from "./lectureTimeline";

describe("lecture timeline", () => {
  it("uses real duration proportions only when every slide has a duration", () => {
    const timeline = buildLectureTimeline([{ id: "a", title: "A", sentenceCount: 2, durationSeconds: 30 }, { id: "b", title: "B", sentenceCount: 1, durationSeconds: 90 }, { id: "c", title: "C", sentenceCount: 0, durationSeconds: 45 }]);
    expect(timeline.axis).toBe("time");
    expect(timeline.segments.map(segment => segment.end - segment.start)).toEqual([30 / 165, 90 / 165, 45 / 165]);
    expect(timeline.positionAt(30 / 165)).toEqual({ slideId: "b", local: { kind: "clip-seconds", seconds: 0 } });
  });
  it("uses equal slide positions for mixed or untimed scripts and clamps boundaries", () => {
    const timeline = buildLectureTimeline([{ id: "a", title: "A", sentenceCount: 2, durationSeconds: 30 }, { id: "b", title: "B", sentenceCount: 3 }, { id: "c", title: "C", sentenceCount: 0 }]);
    expect(timeline.axis).toBe("position");
    expect(timeline.positionAt(1 / 3)?.slideId).toBe("b");
    expect(timeline.positionAt(1)?.local).toEqual({ kind: "slide" });
    expect(timeline.positionAt(-1)?.local).toEqual({ kind: "sentence", index: 0 });
    expect(buildLectureTimeline([]).positionAt(0)).toBeNull();
  });
  it("retains true clip-relative local times inside a mixed position axis", () => {
    const timeline = buildLectureTimeline([
      { id: "script", title: "Script", sentenceCount: 2 },
      { id: "clip", title: "Clip", sentenceCount: 0, clipSeconds: 30, clipStartSeconds: 45 },
      { id: "still", title: "Still", sentenceCount: 0 },
    ]);
    expect(timeline.axis).toBe("position");
    expect(timeline.positionAt(0.5)).toEqual({ slideId: "clip", local: { kind: "clip-seconds", seconds: 60 } });
    expect(timeline.positionAt(1 / 3)?.slideId).toBe("clip");
  });
  it("keeps exact internal boundaries on the following segment and the final endpoint on the last", () => {
    const timeline = buildLectureTimeline([{ id: "a", title: "A", sentenceCount: 2 }, { id: "b", title: "B", sentenceCount: 3 }, { id: "c", title: "C", sentenceCount: 0 }]);
    expect(timeline.positionAt(1 / 3)).toEqual({ slideId: "b", local: { kind: "sentence", index: 0 } });
    expect(timeline.positionAt(2 / 3)).toEqual({ slideId: "c", local: { kind: "slide" } });
    expect(timeline.positionAt(1)).toEqual({ slideId: "c", local: { kind: "slide" } });
  });
  it("rebuilds positions from the current visible order and late duration metadata", () => {
    const untimed = buildLectureTimeline([{ id: "third", title: "Third", sentenceCount: 0 }, { id: "first", title: "First", sentenceCount: 1 }]);
    expect(untimed.positionAt(0)?.slideId).toBe("third");
    const timed = buildLectureTimeline([{ id: "third", title: "Third", sentenceCount: 0, durationSeconds: 30 }, { id: "first", title: "First", sentenceCount: 1, durationSeconds: 90 }]);
    expect(timed.axis).toBe("time");
    expect(timed.positionAt(.25)).toEqual({ slideId: "first", local: { kind: "clip-seconds", seconds: 0 } });
  });
  it("represents a scriptless untimed slide as a discrete chapter position", () => {
    const timeline = buildLectureTimeline([{ id: "empty", title: "Empty", sentenceCount: 0 }]);
    expect(timeline.positionAt(0)).toEqual({ slideId: "empty", local: { kind: "slide" } });
  });
});
