export function formatLectureAudioTime(seconds: number) {
  const value = Math.max(0, Math.floor(seconds));
  return Math.floor(value / 60) + ":" + String(value % 60).padStart(2, "0");
}

export function getLectureSentenceOffsets(script: string, sentenceStarts?: number[]) {
  if (sentenceStarts?.length) return sentenceStarts;
  if (!script) return [];
  if (typeof Intl.Segmenter === "function") return Array.from(
    new Intl.Segmenter(undefined, { granularity: "sentence" }).segment(script), part => part.index,
  );
  return [0, ...Array.from(script.matchAll(/[.!?]\s+/g), match => match.index + match[0].length)]
    .filter(offset => offset < script.length);
}
