import type { AudioWaveformEnvelope } from "./audioWaveform";

export const AUDIO_STUDIO_FORMAT = "lycium-audio-project" as const;
export const AUDIO_STUDIO_SCHEMA_VERSION = 1;
export const AUDIO_TIMEBASE = 1_000_000; // timeline timestamps are integer microseconds

export type AudioStudioErrorCode = "INVALID_PROJECT" | "NOT_FOUND" | "INVALID_OPERATION" | "UNSUPPORTED";
export class AudioStudioError extends Error {
  readonly code: AudioStudioErrorCode;
  readonly details: Record<string, unknown>;
  constructor(code: AudioStudioErrorCode, message: string, details: Record<string, unknown> = {}) {
    super(message);
    this.code = code;
    this.details = details;
    this.name = "AudioStudioError";
  }
}

export type AudioAsset = {
  id: string;
  fileName: string;
  mediaType: string;
  byteLength: number;
  durationUs: number;
  sampleRate: number;
  channelCount: number;
  waveform: AudioWaveformEnvelope;
  importedAt: string;
};

export type AudioEffect =
  | { id: string; kind: "gain"; gain: number; enabled: boolean }
  | { id: string; kind: "lowpass" | "highpass"; frequencyHz: number; enabled: boolean }
  | { id: string; kind: "normalize"; targetPeak: number; enabled: boolean }
  | { id: string; kind: "noise-reduction"; strength: number; enabled: boolean }
  | { id: string; kind: "reverse"; enabled: boolean };

export type AudioTrack = {
  id: string;
  name: string;
  order: number;
  height: number;
  volume: number;
  pan: number;
  muted: boolean;
  solo: boolean;
  effects: AudioEffect[];
};

export type AudioClip = {
  id: string;
  name: string;
  assetId: string;
  trackId: string;
  positionUs: number;
  sourceStartUs: number;
  sourceEndUs: number;
  gain: number;
  playbackRate: number;
  fadeInUs: number;
  fadeOutUs: number;
  effects: AudioEffect[];
};

export type AudioMarker = { id: string; name: string; positionUs: number; color: string };
export type AudioProject = {
  format: typeof AUDIO_STUDIO_FORMAT;
  schemaVersion: number;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  sampleRate: number;
  masterVolume: number;
  assets: AudioAsset[];
  tracks: AudioTrack[];
  clips: AudioClip[];
  markers: AudioMarker[];
};

export type AudioClipDraft = Partial<Pick<AudioClip, "name" | "sourceStartUs" | "sourceEndUs" | "gain" | "playbackRate" | "fadeInUs" | "fadeOutUs" | "effects">> & {
  id: string;
  assetId: string;
  trackId: string;
  positionUs?: number;
};

export function audioFramesAtTimeUs(timeUs: number, sampleRate: number): number {
  assertTime(timeUs);
  if (!Number.isSafeInteger(sampleRate) || sampleRate <= 0) throw new AudioStudioError("INVALID_OPERATION", "Sample rate must be a positive integer.");
  // The editor uses nearest-frame rounding (half up); exports therefore never drift by truncating each clip.
  return Math.floor(timeUs * sampleRate / AUDIO_TIMEBASE + 0.5);
}

export function audioTimeUsFromFrames(frames: number, sampleRate: number): number {
  if (!Number.isSafeInteger(frames) || frames < 0 || !Number.isSafeInteger(sampleRate) || sampleRate <= 0) {
    throw new AudioStudioError("INVALID_OPERATION", "Frame positions and sample rates must be non-negative integers.");
  }
  return Math.floor(frames * AUDIO_TIMEBASE / sampleRate + 0.5);
}

export function createEmptyAudioProject(id: string, name = "Untitled audio project", now = new Date().toISOString()): AudioProject {
  if (!id.trim()) throw new AudioStudioError("INVALID_PROJECT", "Project ID is required.");
  return { format: AUDIO_STUDIO_FORMAT, schemaVersion: AUDIO_STUDIO_SCHEMA_VERSION, id, name: name.trim() || "Untitled audio project", createdAt: now, updatedAt: now, sampleRate: 48_000, masterVolume: 1, assets: [], tracks: [], clips: [], markers: [] };
}

function assertTime(value: number, label = "Time"): void {
  if (!Number.isSafeInteger(value) || value < 0) throw new AudioStudioError("INVALID_OPERATION", `${label} must be a non-negative integer number of microseconds.`);
}

function uniqueIds<T extends { id: string }>(items: T[], label: string): Set<string> {
  const ids = new Set<string>();
  for (const item of items) {
    if (!item.id || ids.has(item.id)) throw new AudioStudioError("INVALID_PROJECT", `${label} IDs must be non-empty and unique.`, { id: item.id });
    ids.add(item.id);
  }
  return ids;
}

function validGain(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0 || value > 4) throw new AudioStudioError("INVALID_PROJECT", `${label} must be between 0 and 4.`);
}

function validateEffect(effect: AudioEffect, sampleRate: number): void {
  if (!effect.id || typeof effect.enabled !== "boolean") throw new AudioStudioError("INVALID_PROJECT", "Audio effects require an ID and enabled state.");
  if (effect.kind === "gain") validGain(effect.gain, "Effect gain");
  else if (effect.kind === "lowpass" || effect.kind === "highpass") {
    if (!Number.isFinite(effect.frequencyHz) || effect.frequencyHz <= 0 || effect.frequencyHz >= sampleRate / 2) throw new AudioStudioError("INVALID_PROJECT", "Filter frequency must be between 0 and the Nyquist frequency.");
  } else if (effect.kind === "normalize") {
    if (!Number.isFinite(effect.targetPeak) || effect.targetPeak <= 0 || effect.targetPeak > 1) throw new AudioStudioError("INVALID_PROJECT", "Normalization target must be between 0 and 1.");
  } else if (effect.kind === "noise-reduction") {
    if (!Number.isFinite(effect.strength) || effect.strength < 0 || effect.strength > 1) throw new AudioStudioError("INVALID_PROJECT", "Noise reduction strength must be between 0 and 1.");
  } else if (effect.kind !== "reverse") throw new AudioStudioError("UNSUPPORTED", "This audio effect is not supported by this project version.");
}

export function validateAudioProject(project: AudioProject): void {
  if (!project || project.format !== AUDIO_STUDIO_FORMAT || project.schemaVersion !== AUDIO_STUDIO_SCHEMA_VERSION) throw new AudioStudioError("INVALID_PROJECT", "This is not a supported Lycium Audio Studio project.");
  if (!project.id.trim() || !project.name.trim()) throw new AudioStudioError("INVALID_PROJECT", "Project ID and name are required.");
  if (!Number.isSafeInteger(project.sampleRate) || project.sampleRate < 8_000 || project.sampleRate > 192_000) throw new AudioStudioError("INVALID_PROJECT", "Project sample rate must be between 8 kHz and 192 kHz.");
  validGain(project.masterVolume, "Master volume");
  const assetIds = uniqueIds(project.assets, "Audio asset");
  const trackIds = uniqueIds(project.tracks, "Audio track");
  uniqueIds(project.clips, "Audio clip");
  uniqueIds(project.markers, "Audio marker");
  for (const asset of project.assets) {
    if (!asset.fileName.trim() || !Number.isSafeInteger(asset.byteLength) || asset.byteLength < 0 || !Number.isSafeInteger(asset.durationUs) || asset.durationUs <= 0 || !Number.isSafeInteger(asset.sampleRate) || asset.sampleRate < 1 || !Number.isSafeInteger(asset.channelCount) || asset.channelCount < 1 || asset.channelCount > 32) {
      throw new AudioStudioError("INVALID_PROJECT", "Audio asset metadata is invalid.", { assetId: asset.id });
    }
    if (asset.waveform.sampleRate !== asset.sampleRate || asset.waveform.channels.length !== asset.channelCount || asset.waveform.channels.some(channel => channel.min.length !== channel.max.length)) throw new AudioStudioError("INVALID_PROJECT", "Audio asset waveform metadata does not match its channels.", { assetId: asset.id });
  }
  for (const track of project.tracks) {
    if (!track.name.trim() || !Number.isSafeInteger(track.order) || track.order < 0 || !Number.isFinite(track.height) || track.height < 56 || track.height > 360 || !Number.isFinite(track.pan) || track.pan < -1 || track.pan > 1) throw new AudioStudioError("INVALID_PROJECT", "Audio track settings are invalid.", { trackId: track.id });
    validGain(track.volume, "Track volume");
    for (const effect of track.effects) { validateEffect(effect, project.sampleRate); if (effect.kind === "reverse" || effect.kind === "normalize" || effect.kind === "noise-reduction") throw new AudioStudioError("UNSUPPORTED", "Reverse, normalization and noise reduction are clip effects in this version."); }
  }
  for (const clip of project.clips) {
    if (!assetIds.has(clip.assetId) || !trackIds.has(clip.trackId)) throw new AudioStudioError("INVALID_PROJECT", "An audio clip references a missing asset or track.", { clipId: clip.id });
    assertTime(clip.positionUs, "Clip timeline position"); assertTime(clip.sourceStartUs, "Clip source start"); assertTime(clip.sourceEndUs, "Clip source end");
    const asset = project.assets.find(item => item.id === clip.assetId)!;
    if (clip.sourceEndUs <= clip.sourceStartUs || clip.sourceEndUs > asset.durationUs) throw new AudioStudioError("INVALID_PROJECT", "Audio clip source boundaries are outside the source asset.", { clipId: clip.id });
    validGain(clip.gain, "Clip gain");
    if (!Number.isFinite(clip.playbackRate) || clip.playbackRate < 0.25 || clip.playbackRate > 4) throw new AudioStudioError("INVALID_PROJECT", "Clip playback rate must be between 0.25× and 4×.", { clipId: clip.id });
    assertTime(clip.fadeInUs, "Fade-in duration"); assertTime(clip.fadeOutUs, "Fade-out duration");
    const duration = audioClipDurationUs(clip);
    if (clip.fadeInUs + clip.fadeOutUs > duration) throw new AudioStudioError("INVALID_PROJECT", "Fade-in and fade-out cannot exceed the clip duration.", { clipId: clip.id });
    for (const effect of clip.effects) {
      validateEffect(effect, asset.sampleRate);
      if (effect.kind === "noise-reduction" && effect.enabled && asset.durationUs > 60_000_000) throw new AudioStudioError("UNSUPPORTED", "Noise reduction supports source files up to 60 seconds.");
    }
  }
  for (const marker of project.markers) { assertTime(marker.positionUs, "Marker position"); if (!marker.name.trim()) throw new AudioStudioError("INVALID_PROJECT", "Marker names cannot be empty."); }
}

export function parseAudioProject(value: unknown): AudioProject {
  let parsed: unknown = value;
  if (typeof value === "string") {
    try { parsed = JSON.parse(value); } catch { throw new AudioStudioError("INVALID_PROJECT", "Project file is not valid JSON."); }
  }
  if (!parsed || typeof parsed !== "object") throw new AudioStudioError("INVALID_PROJECT", "Project data is missing.");
  const project = parsed as AudioProject;
  validateAudioProject(project);
  return project;
}

export function audioClipDurationUs(clip: Pick<AudioClip, "sourceStartUs" | "sourceEndUs" | "playbackRate">): number {
  return Math.floor((clip.sourceEndUs - clip.sourceStartUs) / clip.playbackRate + 0.5);
}

export function getAudioProjectDurationUs(project: AudioProject): number {
  return project.clips.reduce((max, clip) => Math.max(max, clip.positionUs + audioClipDurationUs(clip)), 0);
}

export function addAudioAsset(project: AudioProject, asset: AudioAsset): AudioProject {
  if (project.assets.some(item => item.id === asset.id)) throw new AudioStudioError("INVALID_OPERATION", "Audio asset already exists in this project.", { assetId: asset.id });
  const next = { ...project, assets: [...project.assets, asset] };
  validateAudioProject(next);
  return next;
}

export function createAudioTrack(project: AudioProject, id: string, name = `Track ${project.tracks.length + 1}`): AudioProject {
  if (!id.trim() || project.tracks.some(track => track.id === id)) throw new AudioStudioError("INVALID_OPERATION", "A new track needs a unique ID.");
  const nextOrder = project.tracks.reduce((max, existing) => Math.max(max, existing.order), -1) + 1;
  const track: AudioTrack = { id, name: name.trim() || `Track ${project.tracks.length + 1}`, order: nextOrder, height: 120, volume: 1, pan: 0, muted: false, solo: false, effects: [] };
  return { ...project, tracks: [...project.tracks, track] };
}

export function createAudioClip(project: AudioProject, draft: AudioClipDraft): AudioProject {
  const asset = project.assets.find(item => item.id === draft.assetId);
  if (!asset) throw new AudioStudioError("NOT_FOUND", "Audio asset was not found.", { assetId: draft.assetId });
  if (!project.tracks.some(item => item.id === draft.trackId)) throw new AudioStudioError("NOT_FOUND", "Audio track was not found.", { trackId: draft.trackId });
  if (project.clips.some(item => item.id === draft.id)) throw new AudioStudioError("INVALID_OPERATION", "Audio clip ID already exists.", { clipId: draft.id });
  const clip: AudioClip = {
    id: draft.id, assetId: asset.id, trackId: draft.trackId, name: draft.name?.trim() || asset.fileName,
    positionUs: draft.positionUs ?? 0, sourceStartUs: draft.sourceStartUs ?? 0, sourceEndUs: draft.sourceEndUs ?? asset.durationUs,
    gain: draft.gain ?? 1, playbackRate: draft.playbackRate ?? 1, fadeInUs: draft.fadeInUs ?? 0, fadeOutUs: draft.fadeOutUs ?? 0,
    effects: draft.effects ? [...draft.effects] : [],
  };
  const next = { ...project, clips: [...project.clips, clip] };
  validateAudioProject(next);
  return next;
}

export function updateAudioClip(project: AudioProject, id: string, patch: Partial<Omit<AudioClip, "id">>): AudioProject {
  const current = project.clips.find(clip => clip.id === id);
  if (!current) throw new AudioStudioError("NOT_FOUND", "Audio clip was not found.", { clipId: id });
  const next = { ...project, clips: project.clips.map(clip => clip.id === id ? { ...clip, ...patch, id } : clip) };
  validateAudioProject(next);
  return next;
}

export function moveAudioClip(project: AudioProject, id: string, positionUs: number, trackId?: string): AudioProject {
  assertTime(positionUs, "Clip timeline position");
  if (trackId && !project.tracks.some(track => track.id === trackId)) throw new AudioStudioError("NOT_FOUND", "Destination track was not found.", { trackId });
  return updateAudioClip(project, id, { positionUs, ...(trackId ? { trackId } : {}) });
}

/** Keeps the selected timeline section; source boundaries are rounded to the nearest source sample on export. */
export function trimAudioClip(project: AudioProject, id: string, timelineStartUs: number, timelineEndUs: number): AudioProject {
  const clip = project.clips.find(item => item.id === id);
  if (!clip) throw new AudioStudioError("NOT_FOUND", "Audio clip was not found.", { clipId: id });
  assertTime(timelineStartUs, "Trim start"); assertTime(timelineEndUs, "Trim end");
  const durationUs = audioClipDurationUs(clip);
  const start = Math.max(clip.positionUs, timelineStartUs);
  const end = Math.min(clip.positionUs + durationUs, timelineEndUs);
  if (end <= start) throw new AudioStudioError("INVALID_OPERATION", "The trimmed section must overlap the clip.");
  const sourceStartUs = clip.sourceStartUs + Math.floor((start - clip.positionUs) * clip.playbackRate + 0.5);
  const sourceEndUs = clip.sourceEndUs - Math.floor((clip.positionUs + durationUs - end) * clip.playbackRate + 0.5);
  const trimFromLeftUs = start - clip.positionUs;
  const trimFromRightUs = clip.positionUs + durationUs - end;
  return updateAudioClip(project, id, { positionUs: start, sourceStartUs, sourceEndUs, fadeInUs: Math.max(0, clip.fadeInUs - trimFromLeftUs), fadeOutUs: Math.max(0, clip.fadeOutUs - trimFromRightUs) });
}

/** Resizes either edge and reveals the original source again when an edge is dragged outward. */
export function resizeAudioClip(project: AudioProject, id: string, timelineStartUs: number, timelineEndUs: number): AudioProject {
  const clip = project.clips.find(item => item.id === id);
  if (!clip) throw new AudioStudioError("NOT_FOUND", "Audio clip was not found.", { clipId: id });
  assertTime(timelineStartUs, "Clip start"); assertTime(timelineEndUs, "Clip end");
  if (timelineEndUs <= timelineStartUs) throw new AudioStudioError("INVALID_OPERATION", "An audio clip must have positive duration.");
  const asset = project.assets.find(item => item.id === clip.assetId)!;
  const oldEndUs = clip.positionUs + audioClipDurationUs(clip);
  const requestedStart = clip.sourceStartUs + (timelineStartUs - clip.positionUs) * clip.playbackRate;
  const requestedEnd = clip.sourceEndUs + (timelineEndUs - oldEndUs) * clip.playbackRate;
  const sourceStartUs = Math.max(0, Math.min(clip.sourceEndUs - 1, Math.round(requestedStart)));
  const sourceEndUs = Math.max(sourceStartUs + 1, Math.min(asset.durationUs, Math.round(requestedEnd)));
  if (sourceEndUs <= sourceStartUs) throw new AudioStudioError("INVALID_OPERATION", "The clip must include at least one sample from its source.");
  const positionUs = Math.max(0, Math.round(clip.positionUs + (sourceStartUs - clip.sourceStartUs) / clip.playbackRate));
  return updateAudioClip(project, id, { positionUs, sourceStartUs, sourceEndUs, fadeInUs: Math.min(clip.fadeInUs, audioClipDurationUs({ sourceStartUs, sourceEndUs, playbackRate: clip.playbackRate })), fadeOutUs: Math.min(clip.fadeOutUs, audioClipDurationUs({ sourceStartUs, sourceEndUs, playbackRate: clip.playbackRate })) });
}

/** Restores source portions hidden by a non-destructive trim and moves the clip left when possible. */
export function restoreTrimmedAudioClip(project: AudioProject, id: string): AudioProject {
  const clip = project.clips.find(item => item.id === id);
  if (!clip) throw new AudioStudioError("NOT_FOUND", "Audio clip was not found.", { clipId: id });
  const asset = project.assets.find(item => item.id === clip.assetId)!;
  const restoredPositionUs = Math.max(0, clip.positionUs - Math.floor(clip.sourceStartUs / clip.playbackRate + 0.5));
  return updateAudioClip(project, id, { positionUs: restoredPositionUs, sourceStartUs: 0, sourceEndUs: asset.durationUs });
}

export function splitAudioClip(project: AudioProject, id: string, atUs: number, newId: string): { project: AudioProject; clipIds: [string, string] } {
  const clip = project.clips.find(item => item.id === id);
  if (!clip) throw new AudioStudioError("NOT_FOUND", "Audio clip was not found.", { clipId: id });
  assertTime(atUs, "Split position");
  const durationUs = audioClipDurationUs(clip);
  if (atUs <= clip.positionUs || atUs >= clip.positionUs + durationUs) throw new AudioStudioError("INVALID_OPERATION", "Split position must fall inside the clip.");
  if (project.clips.some(item => item.id === newId)) throw new AudioStudioError("INVALID_OPERATION", "The split needs a new clip ID.");
  const sourceSplitUs = clip.sourceStartUs + Math.floor((atUs - clip.positionUs) * clip.playbackRate + 0.5);
  const leftDuration = atUs - clip.positionUs;
  const rightDuration = clip.positionUs + durationUs - atUs;
  const left: AudioClip = { ...clip, sourceEndUs: sourceSplitUs, fadeOutUs: Math.min(clip.fadeOutUs, leftDuration) };
  const right: AudioClip = { ...clip, id: newId, positionUs: atUs, sourceStartUs: sourceSplitUs, fadeInUs: Math.min(clip.fadeInUs, rightDuration) };
  const next = { ...project, clips: project.clips.flatMap(item => item.id === id ? [left, right] : [item]) };
  validateAudioProject(next);
  return { project: next, clipIds: [left.id, right.id] };
}

export function duplicateAudioClip(project: AudioProject, id: string, newId: string, offsetUs = audioClipDurationUs(project.clips.find(item => item.id === id) ?? { sourceStartUs: 0, sourceEndUs: 0, playbackRate: 1 })): AudioProject {
  const original = project.clips.find(clip => clip.id === id);
  if (!original) throw new AudioStudioError("NOT_FOUND", "Audio clip was not found.", { clipId: id });
  if (project.clips.some(clip => clip.id === newId)) throw new AudioStudioError("INVALID_OPERATION", "Duplicate clip needs a new ID.");
  const copy = { ...original, id: newId, positionUs: original.positionUs + offsetUs, effects: original.effects.map(effect => ({ ...effect })) };
  const next = { ...project, clips: [...project.clips, copy] };
  validateAudioProject(next);
  return next;
}

export function deleteAudioClip(project: AudioProject, id: string): AudioProject {
  if (!project.clips.some(clip => clip.id === id)) return project;
  return { ...project, clips: project.clips.filter(clip => clip.id !== id) };
}

/** Deletes a time range on every track. Ripple mode closes the gap globally; ordinary deletion leaves silence. */
export function deleteAudioTimeRange(project: AudioProject, startUs: number, endUs: number, ripple: boolean, newId: () => string): AudioProject {
  assertTime(startUs, "Selection start"); assertTime(endUs, "Selection end");
  if (endUs <= startUs) throw new AudioStudioError("INVALID_OPERATION", "Select a non-empty timeline range first.");
  const removed = endUs - startUs;
  const clips: AudioClip[] = [];
  const usedClipIds = new Set(project.clips.map(clip => clip.id));
  const nextUniqueClipId = () => {
    const id = newId();
    if (!id || usedClipIds.has(id)) throw new AudioStudioError("INVALID_OPERATION", "A range edit needs a unique clip ID.");
    usedClipIds.add(id);
    return id;
  };
  for (const clip of project.clips) {
    const duration = audioClipDurationUs(clip), clipStart = clip.positionUs, clipEnd = clipStart + duration;
    if (clipEnd <= startUs) { clips.push(clip); continue; }
    if (clipStart >= endUs) { clips.push({ ...clip, positionUs: ripple ? clipStart - removed : clipStart }); continue; }
    const beforeEnd = Math.min(clipEnd, startUs);
    const afterStart = Math.max(clipStart, endUs);
    const hasBefore = beforeEnd > clipStart;
    const hasAfter = afterStart < clipEnd;
    if (!hasBefore && !hasAfter) continue;
    const sourceAt = (timelineUs: number) => clip.sourceStartUs + Math.floor((timelineUs - clipStart) * clip.playbackRate + 0.5);
    if (hasBefore) {
      const sourceEndUs = sourceAt(beforeEnd);
      clips.push({ ...clip, sourceEndUs, fadeOutUs: Math.min(clip.fadeOutUs, beforeEnd - clipStart) });
    }
    if (hasAfter) {
      const sourceStartUs = sourceAt(afterStart);
      const positionUs = ripple ? startUs : afterStart;
      clips.push({ ...clip, id: hasBefore ? nextUniqueClipId() : clip.id, sourceStartUs, positionUs, fadeInUs: Math.min(clip.fadeInUs, clipEnd - afterStart) });
    }
  }
  const next = { ...project, clips };
  validateAudioProject(next);
  return next;
}

export function setAudioTrack(project: AudioProject, id: string, patch: Partial<Omit<AudioTrack, "id">>): AudioProject {
  const current = project.tracks.find(track => track.id === id);
  if (!current) throw new AudioStudioError("NOT_FOUND", "Audio track was not found.", { trackId: id });
  const next = { ...project, tracks: project.tracks.map(track => track.id === id ? { ...track, ...patch, id } : track) };
  validateAudioProject(next);
  return next;
}

export function setAudioMasterVolume(project: AudioProject, volume: number): AudioProject {
  const next = { ...project, masterVolume: volume };
  validateAudioProject(next);
  return next;
}

export function cropAudioProjectToRange(project: AudioProject, startUs: number, endUs: number): AudioProject {
  assertTime(startUs, "Selection start"); assertTime(endUs, "Selection end");
  if (endUs <= startUs) throw new AudioStudioError("INVALID_OPERATION", "Select a non-empty range to crop.");
  const cropped = project.clips.flatMap(clip => {
    const clipEnd = clip.positionUs + audioClipDurationUs(clip);
    const begin = Math.max(clip.positionUs, startUs), end = Math.min(clipEnd, endUs);
    if (end <= begin) return [];
    const sourceStartUs = clip.sourceStartUs + Math.floor((begin - clip.positionUs) * clip.playbackRate + 0.5);
    const sourceEndUs = clip.sourceEndUs - Math.floor((clipEnd - end) * clip.playbackRate + 0.5);
    return [{ ...clip, positionUs: begin - startUs, sourceStartUs, sourceEndUs, fadeInUs: Math.min(clip.fadeInUs, end - begin), fadeOutUs: Math.min(clip.fadeOutUs, end - begin) }];
  });
  const next = { ...project, clips: cropped, markers: project.markers.filter(marker => marker.positionUs >= startUs && marker.positionUs <= endUs).map(marker => ({ ...marker, positionUs: marker.positionUs - startUs })) };
  validateAudioProject(next);
  return next;
}

export type AudioStudioCommand =
  | { type: "track.create"; id: string; name: string }
  | { type: "track.update"; id: string; patch: Partial<Omit<AudioTrack, "id">> }
  | { type: "clip.create"; clip: AudioClipDraft }
  | { type: "clip.update"; id: string; patch: Partial<Omit<AudioClip, "id">> }
  | { type: "clip.move"; id: string; positionUs: number; trackId?: string }
  | { type: "clip.trim"; id: string; startUs: number; endUs: number }
  | { type: "clip.resize"; id: string; startUs: number; endUs: number }
  | { type: "clip.restore-trim"; id: string }
  | { type: "clip.split"; id: string; atUs: number; newId: string }
  | { type: "clip.duplicate"; id: string; newId: string; offsetUs?: number }
  | { type: "clip.delete"; id: string }
  | { type: "timeline.delete-range"; startUs: number; endUs: number; ripple: boolean; newIds: string[] }
  | { type: "project.master-volume"; volume: number };

export type AudioStudioCommandResult = { command: AudioStudioCommand["type"]; value?: unknown };

export const audioStudioAgentApi = {
  version: AUDIO_STUDIO_SCHEMA_VERSION,
  capabilities: ["asset-import", "tracks", "clips", "trim", "restore-trim", "split", "move", "copy", "delete", "mute-solo", "gain", "pan", "fade", "filter", "undo-redo", "wav-export", "local-projects"] as const,
  inspect(value: unknown) {
    const project = parseAudioProject(value);
    return { projectId: project.id, name: project.name, durationUs: getAudioProjectDurationUs(project), assetCount: project.assets.length, trackCount: project.tracks.length, clipCount: project.clips.length, sampleRate: project.sampleRate };
  },
  execute(value: unknown, commands: readonly AudioStudioCommand[]): { ok: true; project: AudioProject; undoSnapshot: AudioProject; results: AudioStudioCommandResult[] } | { ok: false; error: { code: string; message: string }; failedCommandIndex: number } {
    const original = parseAudioProject(value);
    let project = original;
    const results: AudioStudioCommandResult[] = [];
    try {
      for (const [index, command] of commands.entries()) {
        switch (command.type) {
          case "track.create": project = createAudioTrack(project, command.id, command.name); break;
          case "track.update": project = setAudioTrack(project, command.id, command.patch); break;
          case "clip.create": project = createAudioClip(project, command.clip); break;
          case "clip.update": project = updateAudioClip(project, command.id, command.patch); break;
          case "clip.move": project = moveAudioClip(project, command.id, command.positionUs, command.trackId); break;
          case "clip.trim": project = trimAudioClip(project, command.id, command.startUs, command.endUs); break;
          case "clip.resize": project = resizeAudioClip(project, command.id, command.startUs, command.endUs); break;
          case "clip.restore-trim": project = restoreTrimmedAudioClip(project, command.id); break;
          case "clip.split": { const split = splitAudioClip(project, command.id, command.atUs, command.newId); project = split.project; results.push({ command: command.type, value: split.clipIds }); continue; }
          case "clip.duplicate": project = duplicateAudioClip(project, command.id, command.newId, command.offsetUs); break;
          case "clip.delete": project = deleteAudioClip(project, command.id); break;
          case "timeline.delete-range": { let ids = 0; project = deleteAudioTimeRange(project, command.startUs, command.endUs, command.ripple, () => { const id = command.newIds[ids++]; if (!id) throw new AudioStudioError("INVALID_OPERATION", "Provide an ID for each clip created by range editing."); return id; }); break; }
          case "project.master-volume": project = setAudioMasterVolume(project, command.volume); break;
          default: throw new AudioStudioError("UNSUPPORTED", "This editing operation is not supported.");
        }
        results.push({ command: command.type });
        if (index < commands.length - 1) validateAudioProject(project);
      }
      validateAudioProject(project);
      return { ok: true, project: { ...project, updatedAt: new Date().toISOString() }, undoSnapshot: original, results };
    } catch (error) {
      const reason = error instanceof Error ? error : new Error("Audio operation failed.");
      return { ok: false, error: { code: error instanceof AudioStudioError ? error.code : "INVALID_OPERATION", message: reason.message }, failedCommandIndex: results.length };
    }
  },
};
