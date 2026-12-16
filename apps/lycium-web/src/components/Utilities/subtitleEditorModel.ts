export interface SubtitleCueData {
  start: string;
  end: string;
  text: string;
}

export function subtitleTimestampMs(value: string): number | null {
  const match = value.trim().match(/^(\d{2,}):(\d{2}):(\d{2}),(\d{3})$/);
  if (!match) return null;
  const [, hours, minutes, seconds, millis] = match;
  if (Number(minutes) > 59 || Number(seconds) > 59) return null;
  return Number(hours) * 3_600_000 + Number(minutes) * 60_000 + Number(seconds) * 1_000 + Number(millis);
}

export function parseSrt(source: string): SubtitleCueData[] {
  const normalized = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
  if (!normalized) throw new Error("The SRT file is empty.");
  const blocks = normalized.split(/\n\s*\n/);
  const cues = blocks.map((block, index) => {
    const lines = block.split("\n");
    const sequence = lines.shift()?.trim();
    const timing = lines.shift()?.match(/^((?:\d{2,}:){2}\d{2},\d{3})\s+-->\s+((?:\d{2,}:){2}\d{2},\d{3})$/);
    const text = lines.join("\n").trim();
    if (!sequence || !/^\d+$/.test(sequence) || !timing || !text) {
      throw new Error(`Could not read SRT cue ${index + 1}. Check its sequence number, timestamps, and text.`);
    }
    const [, start, end] = timing;
    const startMs = subtitleTimestampMs(start);
    const endMs = subtitleTimestampMs(end);
    if (startMs === null || endMs === null || endMs <= startMs) {
      throw new Error(`SRT cue ${index + 1} has an invalid time range.`);
    }
    return { start, end, text };
  });
  return cues.sort((a, b) => (subtitleTimestampMs(a.start) ?? 0) - (subtitleTimestampMs(b.start) ?? 0));
}
