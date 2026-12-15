import { splitSpeechIntoChunks } from "./textToSpeechReaderModel";

export type SpeechSectionStatus = "generated" | "modified" | "pending" | "generating" | "error";

export type SpeechSectionChunk = {
  id: string;
  text: string;
  status: "pending" | "generating" | "ready" | "error";
  audio?: Blob;
  durationSeconds?: number;
  error?: string;
};

export type SpeechSection = {
  id: string;
  index: number;
  text: string;
  signature: string;
  status: SpeechSectionStatus;
  hadGeneratedAudio: boolean;
  chunks: SpeechSectionChunk[];
  error?: string;
};

export type FlatSpeechSegment = {
  id: string;
  sectionIndex: number;
  chunkIndex: number;
  text: string;
  status: SpeechSectionChunk["status"];
  audio?: Blob;
  durationSeconds?: number;
  error?: string;
};

export function readySpeechDuration(segments: readonly FlatSpeechSegment[]): number {
  let seconds = 0;
  for (const segment of segments) {
    if (segment.status !== "ready" || !segment.durationSeconds) break;
    seconds += segment.durationSeconds;
  }
  return seconds;
}

export function elapsedSpeechDuration(segments: readonly FlatSpeechSegment[], currentIndex: number, currentTime: number): number {
  let total = 0;
  for (let index = 0; index < Math.min(currentIndex, segments.length); index += 1) {
    total += segments[index]!.durationSeconds ?? 0;
  }
  return total + currentTime;
}

export function splitSpeechParagraphs(text: string): string[] {
  const normalized = text.replace(/\r\n?/g, "\n").trim();
  if (!normalized) return [];
  return normalized.split(/\n\s*\n+/).map(part => part.trim()).filter(Boolean);
}

function hashSectionText(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function deriveSectionStatus(chunks: readonly SpeechSectionChunk[], hadGeneratedAudio: boolean): SpeechSectionStatus {
  if (!chunks.length) return hadGeneratedAudio ? "modified" : "pending";
  if (chunks.some(chunk => chunk.status === "generating")) return "generating";
  if (chunks.some(chunk => chunk.status === "error")) return "error";
  if (chunks.every(chunk => chunk.status === "ready")) return "generated";
  return hadGeneratedAudio ? "modified" : "pending";
}

function buildFreshChunks(paragraphText: string, sectionPrefix: string): SpeechSectionChunk[] {
  return splitSpeechIntoChunks(paragraphText).map((chunk, chunkIndex) => ({
    id: `${sectionPrefix}-c${chunkIndex}`,
    text: chunk.text,
    status: "pending",
  }));
}

/**
 * Reconciles script edits into paragraph sections, preserving generated audio for
 * untouched paragraphs and flagging edited paragraphs as `modified`.
 */
export function reconcileSpeechSections(previous: readonly SpeechSection[], nextText: string): SpeechSection[] {
  const paragraphs = splitSpeechParagraphs(nextText);
  if (!paragraphs.length) return [];

  const claimedPrev = new Set<number>();
  const matchedPrevIndex = new Array<number | null>(paragraphs.length).fill(null);

  // Pass 1: exact text match at same index.
  paragraphs.forEach((paragraph, index) => {
    const candidate = previous[index];
    if (candidate && candidate.text === paragraph) {
      matchedPrevIndex[index] = index;
      claimedPrev.add(index);
    }
  });

  // Pass 2: exact text match anywhere unmatched (handles inserted/reordered paragraphs).
  paragraphs.forEach((paragraph, index) => {
    if (matchedPrevIndex[index] !== null) return;
    const foundIndex = previous.findIndex((candidate, prevIdx) => !claimedPrev.has(prevIdx) && candidate.text === paragraph);
    if (foundIndex >= 0) {
      matchedPrevIndex[index] = foundIndex;
      claimedPrev.add(foundIndex);
    }
  });

  return paragraphs.map((paragraph, index) => {
    const exactPrevIdx = matchedPrevIndex[index];
    if (exactPrevIdx !== null) {
      const prior = previous[exactPrevIdx]!;
      const chunks = prior.chunks.map((chunk, chunkIndex) => ({ ...chunk, id: `s${index}-${prior.signature}-c${chunkIndex}` }));
      const hadGeneratedAudio = prior.hadGeneratedAudio || chunks.every(chunk => chunk.status === "ready");
      return {
        id: `s${index}-${prior.signature}`,
        index,
        text: paragraph,
        signature: prior.signature,
        status: deriveSectionStatus(chunks, hadGeneratedAudio),
        hadGeneratedAudio,
        chunks,
        error: prior.error,
      };
    }

    const positionalPrev = !claimedPrev.has(index) ? previous[index] : undefined;
    if (positionalPrev) claimedPrev.add(index);
    const hadGeneratedAudio = Boolean(
      positionalPrev &&
      (positionalPrev.hadGeneratedAudio || positionalPrev.chunks.some(chunk => chunk.status === "ready")),
    );
    const signature = hashSectionText(paragraph);
    const id = `s${index}-${signature}`;
    const chunks = buildFreshChunks(paragraph, id);
    return {
      id,
      index,
      text: paragraph,
      signature,
      status: hadGeneratedAudio ? "modified" : "pending",
      hadGeneratedAudio,
      chunks,
    };
  });
}

export function invalidateSectionsForSettingsChange(previous: readonly SpeechSection[]): SpeechSection[] {
  return previous.map(section => {
    const hadGeneratedAudio = section.hadGeneratedAudio || section.chunks.some(chunk => chunk.status === "ready");
    const chunks = buildFreshChunks(section.text, section.id);
    return {
      ...section,
      hadGeneratedAudio,
      status: hadGeneratedAudio ? "modified" : "pending",
      chunks,
      error: undefined,
    };
  });
}

export function markSectionPendingForRegeneration(section: SpeechSection): SpeechSection {
  const chunks = buildFreshChunks(section.text, section.id);
  const hadGeneratedAudio = section.hadGeneratedAudio || section.chunks.some(chunk => chunk.status === "ready");
  return {
    ...section,
    hadGeneratedAudio,
    status: hadGeneratedAudio ? "modified" : "pending",
    chunks,
    error: undefined,
  };
}

export function sectionDurationSeconds(section: SpeechSection): number {
  return section.chunks.reduce((sum, chunk) => sum + (chunk.durationSeconds ?? 0), 0);
}

export function sectionStartDurationSeconds(sections: readonly SpeechSection[], targetSectionIndex: number): number {
  let seconds = 0;
  for (let i = 0; i < Math.min(targetSectionIndex, sections.length); i += 1) {
    seconds += sectionDurationSeconds(sections[i]!);
  }
  return seconds;
}

export function flattenSectionSegments(sections: readonly SpeechSection[]): FlatSpeechSegment[] {
  const flat: FlatSpeechSegment[] = [];
  sections.forEach((section, sectionIndex) => {
    section.chunks.forEach((chunk, chunkIndex) => {
      flat.push({
        id: chunk.id,
        sectionIndex,
        chunkIndex,
        text: chunk.text,
        status: chunk.status,
        audio: chunk.audio,
        durationSeconds: chunk.durationSeconds,
        error: chunk.error,
      });
    });
  });
  return flat;
}
