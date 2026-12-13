import { parseAtomicDocument } from "../Atom/atomicModel";
import { parseBlackboard } from "../Blackboard/blackboardModel";
import { parseMoleculeDocument } from "../Molecule/moleculeModel";
import { parseReactionDocument } from "../Reaction/reactionModel";
import { parseParticleDocument } from "../Particle/particleModel";
import { parseParticleCommand } from "../Particle/particleCommands";
import type { LectureSceneCue, LectureSentence, SlideshowSlide } from "./slideshowModel";

const DOCUMENT_KEY: Record<string, string> = {
  "atom-studio": "atomDocument",
  "blackboard": "blackboardDocument",
  "molecule-studio": "moleculeDocument",
  "reaction-studio": "reactionDocument",
  "particle-studio": "particleDocument",
};

export function validateLectureScene(slide: SlideshowSlide): void {
  const lecture = slide.lecture;
  if (!lecture) return;
  if (!lecture || !Array.isArray(lecture.sentences) || !Array.isArray(lecture.cues) || lecture.sentences.length > 500 || lecture.cues.length > 500) {
    throw new Error("Presentation contains an invalid lecture scene.");
  }
  const sentenceIds = new Set<string>();
  for (const sentence of lecture.sentences) {
    if (!sentence || typeof sentence.id !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/.test(sentence.id) || sentenceIds.has(sentence.id) || typeof sentence.text !== "string" || !sentence.text.trim() || sentence.text.length > 20_000 || (sentence.spokenText !== undefined && (typeof sentence.spokenText !== "string" || !sentence.spokenText.trim() || sentence.spokenText.length > 20_000)) || (sentence.captionText !== undefined && (typeof sentence.captionText !== "string" || !sentence.captionText.trim() || sentence.captionText.length > 20_000))) {
      throw new Error("Presentation contains an invalid or duplicate lecture sentence.");
    }
    sentenceIds.add(sentence.id);
  }
  if (lecture.sentences.length && lecture.sentences.map(sentence => sentence.text).join("") !== slide.notes) {
    throw new Error("Structured lecture sentences must concatenate exactly to slide notes.");
  }
  const applications = new Map(slide.objects.filter(object => object.type === "slide-application").map(object => [object.lineageId, object]));
  const seenCues = new Set<string>();
  for (const cue of lecture.cues) {
    if (!cue || !sentenceIds.has(cue.sentenceId) || typeof cue.targetLineageId !== "string" || !applications.has(cue.targetLineageId) || (cue.state === undefined) === (cue.operation === undefined)) {
      throw new Error("Presentation contains a lecture cue with an unknown sentence or application.");
    }
    const identity = `${cue.sentenceId}\u0000${cue.targetLineageId}`;
    if (seenCues.has(identity)) throw new Error("A lecture scene cannot target the same application twice at one sentence.");
    seenCues.add(identity);
    const app = applications.get(cue.targetLineageId)!;
    if (app.interactionMode !== "readonly" || app.permissions.allowInteraction) throw new Error("Cue-driven demonstration applications must remain read-only.");
    if (cue.operation) {
      if (app.applicationId === "reaction-studio" && cue.operation.type === "play-reaction" && Object.keys(cue.operation).length === 1) {
        try { parseReactionDocument(app.config.reactionDocument); } catch { throw new Error("Reaction playback cue requires a valid authored Reaction Document V1."); }
      } else if (app.applicationId === "particle-studio" && cue.operation.type === "particle" && Object.keys(cue.operation).length === 2) {
        try { parseParticleDocument(app.config.particleDocument); parseParticleCommand(cue.operation.command); } catch { throw new Error("Particle cue requires a valid authored Particle Studio document and operation."); }
      } else if (app.applicationId === "code-studio-demo" && cue.operation.type === "code-demo-step" && Object.keys(cue.operation).length === 2 && Number.isInteger(cue.operation.stageIndex) && cue.operation.stageIndex >= 0 && cue.operation.stageIndex < Number(app.config.stageCount)) {
        continue;
      } else throw new Error("Lecture cue uses an unsupported operation or target.");
      continue;
    }
    if (!cue.state || typeof cue.state !== "object" || Array.isArray(cue.state)) throw new Error("Lecture cue state must be an object.");
    const expectedKey = DOCUMENT_KEY[app.applicationId];
    if (!expectedKey || Object.keys(cue.state).length !== 1 || !Object.hasOwn(cue.state, expectedKey) || JSON.stringify(cue.state).length > 24_000) {
      throw new Error("Lecture cues may only replace a supported application's validated document.");
    }
    try {
      if (expectedKey === "atomDocument") parseAtomicDocument(cue.state[expectedKey]);
      else if (expectedKey === "blackboardDocument") parseBlackboard(cue.state[expectedKey]);
      else if (expectedKey === "reactionDocument") parseReactionDocument(cue.state[expectedKey]);
      else if (expectedKey === "particleDocument") parseParticleDocument(cue.state[expectedKey]);
      else parseMoleculeDocument(cue.state[expectedKey]);
    } catch {
      throw new Error(`Lecture cue contains an invalid ${app.applicationId} document.`);
    }
  }
}

export function resolveLectureApplicationConfig(slide: SlideshowSlide, sentenceIndex: number): Map<string, Record<string, unknown>> {
  const result = new Map<string, Record<string, unknown>>();
  for (const object of slide.objects) if (object.type === "slide-application") result.set(object.lineageId, object.config);
  const sentences = slide.lecture?.sentences ?? [];
  const selectedId = sentences[Math.max(0, Math.min(sentences.length - 1, sentenceIndex))]?.id;
  if (!selectedId) return result;
  const selectedIndex = sentences.findIndex(sentence => sentence.id === selectedId);
  const sentenceIndices = new Map(sentences.map((sentence, index) => [sentence.id, index]));
  for (const cue of [...(slide.lecture?.cues ?? [])].sort((left, right) => (sentenceIndices.get(left.sentenceId) ?? 0) - (sentenceIndices.get(right.sentenceId) ?? 0))) {
    if ((sentenceIndices.get(cue.sentenceId) ?? Number.MAX_SAFE_INTEGER) > selectedIndex) continue;
    const initial = result.get(cue.targetLineageId);
    if (initial && cue.operation?.type === "particle") {
      const sequence=Array.isArray(initial.particleSequence)?initial.particleSequence as unknown[]:[];
      result.set(cue.targetLineageId,{...initial,particleSequence:[...sequence,cue.operation.command]});
    } else if (initial && cue.operation?.type === "code-demo-step") {
      result.set(cue.targetLineageId, { ...initial, stageIndex: cue.operation.stageIndex });
    } else if (initial && cue.state) result.set(cue.targetLineageId, { ...initial, ...cue.state });
  }
  return result;
}

export function legacyLectureSentences(notes: string): LectureSentence[] {
  if (!notes) return [];
  const Segmenter = Intl.Segmenter;
  const parts = typeof Segmenter === "function"
    ? Array.from(new Segmenter(undefined, { granularity: "sentence" }).segment(notes), part => ({ text: part.segment }))
    : notes.match(/[^.!?]+(?:[.!?]+[\])"'»”’]*\s*|$)/g)?.map(text => ({ text })) ?? [{ text: notes }];
  return parts.filter(part => part.text.trim()).map((part, index) => ({ id: `legacy-sentence-${index + 1}`, text: part.text }));
}

export function materializeLectureSentences(sentences: LectureSentence[]): string {
  return sentences.map(sentence => sentence.text).join("");
}

export type { LectureSceneCue };
