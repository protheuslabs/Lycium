import { flattenSectionSegments } from "./textToSpeechSections";

type SpeechSegment = ReturnType<typeof flattenSectionSegments>[number];

export function getSpeechTimeline(segments: readonly SpeechSegment[], currentIndex: number, currentTime: number) {
  let readyDuration = 0;
  for (const segment of segments) {
    if (segment.status !== "ready" || !segment.durationSeconds) break;
    readyDuration += segment.durationSeconds;
  }

  let elapsedDuration = 0;
  for (let index = 0; index < Math.min(currentIndex, segments.length); index += 1) {
    elapsedDuration += segments[index]!.durationSeconds ?? 0;
  }

  return { readyDuration, elapsedDuration: elapsedDuration + currentTime };
}

