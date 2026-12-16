export type SubtitleCue = { start: number; end: number; text: string };

export function parseSubtitleTime(value: string): number {
  const match = /^(\d{2,5}):([0-5]\d):([0-5]\d)[,.](\d{3})$/.exec(value.trim());
  if (!match) throw new Error("Use HH:MM:SS,mmm for each time.");
  return (+match[1]! * 3600 + +match[2]! * 60 + +match[3]!) * 1000 + +match[4]!;
}

export function formatSubtitleTime(ms: number): string {
  return [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60]
    .map(value => String(value).padStart(2, "0")).join(":") + "," + String(ms % 1000).padStart(3, "0");
}

export function makeSubtitleCue(start: string, end: string, text: string): SubtitleCue {
  const from = parseSubtitleTime(start), to = parseSubtitleTime(end);
  if (from >= to) throw new Error("End time must be later than start time.");
  const caption = text.replace(/\r\n?/g, "\n").trim();
  if (!caption || /\n[^\S\n]*\n/.test(caption)) throw new Error("Enter subtitle text without blank lines inside the cue.");
  if (/(?:^|\n)[ \t]*\d+[ \t]*\n[ \t]*\d{2,5}:\d{2}:\d{2}[,.]\d{3}[ \t]*-->/.test(caption)) {
    throw new Error("Separate numbered cues with a blank line.");
  }
  return { start: from, end: to, text: caption };
}

export function readSubRip(value: string): SubtitleCue[] {
  const source = value.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
  if (!source) throw new Error("The SRT file is empty.");
  const blocks = source.split(/\n(?:[ \t]*\n)+/);
  return blocks.map((block, index) => {
    try {
      const [number, range, ...lines] = block.split("\n");
      const [from, to, extra] = (range ?? "").split("-->");
      if (!/^\d+$/.test(number?.trim() ?? "") || !from || !to || extra !== undefined) throw new Error("Expected a numbered cue and a start --> end line.");
      return makeSubtitleCue(from, to, lines.join("\n"));
    } catch (e) {
      throw new Error(`Cue ${index + 1}: ${e instanceof Error ? e.message : "Invalid subtitle."}`);
    }
  });
}

export function writeSubRip(cues: readonly SubtitleCue[]): string {
  return [...cues].sort((a, b) => a.start - b.start).map((cue, i) =>
    `${i + 1}\n${formatSubtitleTime(cue.start)} --> ${formatSubtitleTime(cue.end)}\n${cue.text}\n`
  ).join("\n");
}

export function decodeSubRip(bytes: ArrayBuffer): SubtitleCue[] {
  let source: string;
  try {
    source = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("Save the SRT file as UTF-8 before importing it.");
  }
  return readSubRip(source);
}
