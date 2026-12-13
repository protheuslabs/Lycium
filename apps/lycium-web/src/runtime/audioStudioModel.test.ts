import { describe, expect, it } from "vitest";
import {
  AUDIO_STUDIO_SCHEMA_VERSION, addAudioAsset, audioFramesAtTimeUs, audioStudioAgentApi, audioTimeUsFromFrames,
  createAudioClip, createAudioTrack, createEmptyAudioProject, deleteAudioTimeRange, duplicateAudioClip,
  getAudioProjectDurationUs, resizeAudioClip, restoreTrimmedAudioClip, splitAudioClip, trimAudioClip,
  validateAudioProject, type AudioAsset, type AudioProject,
} from "./audioStudioModel";

const now = "2026-01-01T00:00:00.000Z";
function projectWithClip(): AudioProject {
  let project = createEmptyAudioProject("project-1", "Test mix", now);
  const asset: AudioAsset = {
    id: "asset-1", fileName: "tone.wav", mediaType: "audio/wav", byteLength: 48_044,
    durationUs: 5_000_000, sampleRate: 48_000, channelCount: 1,
    waveform: { sampleRate: 48_000, durationSeconds: 5, channels: [{ min: [-1, -1], max: [1, 1] }] }, importedAt: now,
  };
  project = addAudioAsset(project, asset);
  project = createAudioTrack(project, "track-1", "Voice");
  project = createAudioClip(project, { id: "clip-1", assetId: asset.id, trackId: "track-1", positionUs: 2_000_000 });
  return project;
}

describe("Audio Studio non-destructive project model", () => {
  it("creates a versioned serializable project with one shared timeline timebase", () => {
    const project = createEmptyAudioProject("new-project", "Session", now);
    expect(project.schemaVersion).toBe(AUDIO_STUDIO_SCHEMA_VERSION);
    expect(JSON.parse(JSON.stringify(project))).toEqual(project);
    expect(audioFramesAtTimeUs(1_000_000, 44_100)).toBe(44_100);
    expect(audioTimeUsFromFrames(44_100, 44_100)).toBe(1_000_000);
    expect(audioFramesAtTimeUs(11, 48_000)).toBe(1); // nearest sample, half-up
  });

  it("places clips without copying source assets and computes their timeline duration", () => {
    const project = projectWithClip();
    const duplicated = duplicateAudioClip(project, "clip-1", "clip-2", 1_000_000);
    expect(duplicated.assets).toHaveLength(1);
    expect(duplicated.clips.map(clip => clip.assetId)).toEqual(["asset-1", "asset-1"]);
    expect(getAudioProjectDurationUs(duplicated)).toBe(8_000_000);
  });

  it("trims source offsets without altering the original asset and can restore hidden audio", () => {
    const original = projectWithClip();
    const trimmed = trimAudioClip(original, "clip-1", 3_000_000, 6_000_000);
    expect(trimmed.clips[0]).toMatchObject({ positionUs: 3_000_000, sourceStartUs: 1_000_000, sourceEndUs: 4_000_000 });
    expect(trimmed.assets[0]?.durationUs).toBe(5_000_000);
    const restored = restoreTrimmedAudioClip(trimmed, "clip-1");
    expect(restored.clips[0]).toMatchObject({ positionUs: 2_000_000, sourceStartUs: 0, sourceEndUs: 5_000_000 });
    expect(() => trimAudioClip(original, "clip-1", 7_000_000, 8_000_000)).toThrow(/overlap/);
  });

  it("resizes a trimmed edge outward to reveal hidden source samples", () => {
    const trimmed = trimAudioClip(projectWithClip(), "clip-1", 3_000_000, 6_000_000);
    const extended = resizeAudioClip(trimmed, "clip-1", 2_000_000, 7_000_000);
    expect(extended.clips[0]).toMatchObject({ positionUs: 2_000_000, sourceStartUs: 0, sourceEndUs: 5_000_000 });
    expect(extended.assets[0]?.byteLength).toBe(trimmed.assets[0]?.byteLength);
  });

  it("splits one clip into two source ranges and preserves their alignment", () => {
    const result = splitAudioClip(projectWithClip(), "clip-1", 4_000_000, "clip-2");
    expect(result.clipIds).toEqual(["clip-1", "clip-2"]);
    expect(result.project.clips).toMatchObject([
      { id: "clip-1", positionUs: 2_000_000, sourceStartUs: 0, sourceEndUs: 2_000_000 },
      { id: "clip-2", positionUs: 4_000_000, sourceStartUs: 2_000_000, sourceEndUs: 5_000_000 },
    ]);
    expect(getAudioProjectDurationUs(result.project)).toBe(7_000_000);
  });

  it("deletes a selection without ripple or closes the gap across every track", () => {
    let project = projectWithClip();
    project = createAudioTrack(project, "track-2", "Music");
    project = createAudioClip(project, { id: "clip-2", assetId: "asset-1", trackId: "track-2", positionUs: 0 });
    let regularSequence = 0;
    const regular = deleteAudioTimeRange(project, 3_000_000, 4_000_000, false, () => `after-regular-${++regularSequence}`);
    expect(regular.clips.find(clip => clip.id === "clip-1")?.positionUs).toBe(2_000_000);
    expect(regular.clips.find(clip => clip.id === "after-regular-1")?.positionUs).toBe(4_000_000);
    expect(regular.clips.find(clip => clip.id === "clip-2")?.positionUs).toBe(0);
    let rippleSequence = 0;
    const ripple = deleteAudioTimeRange(project, 3_000_000, 4_000_000, true, () => `after-ripple-${++rippleSequence}`);
    expect(ripple.clips.find(clip => clip.id === "after-ripple-1")?.positionUs).toBe(3_000_000);
    expect(ripple.clips.find(clip => clip.id === "clip-2")?.positionUs).toBe(0);
    expect(getAudioProjectDurationUs(ripple)).toBe(6_000_000);
  });

  it("applies UI-style command batches through the agent API and rejects a failed batch atomically", () => {
    const original = projectWithClip();
    const good = audioStudioAgentApi.execute(original, [
      { type: "clip.move", id: "clip-1", positionUs: 1_000_000 },
      { type: "track.update", id: "track-1", patch: { volume: 0.5, pan: -0.25 } },
    ]);
    expect(good.ok).toBe(true);
    if (good.ok) {
      expect(good.project.clips[0]?.positionUs).toBe(1_000_000);
      expect(good.project.tracks[0]).toMatchObject({ volume: 0.5, pan: -0.25 });
      expect(good.undoSnapshot).toBe(original);
    }
    const failed = audioStudioAgentApi.execute(original, [
      { type: "clip.move", id: "clip-1", positionUs: 1_000_000 },
      { type: "clip.move", id: "missing", positionUs: 0 },
    ]);
    expect(failed).toMatchObject({ ok: false, failedCommandIndex: 1, error: { code: "NOT_FOUND" } });
    expect(original.clips[0]?.positionUs).toBe(2_000_000);
  });

  it("rejects clips whose asset or track references are missing", () => {
    const project = createEmptyAudioProject("project", "Invalid", now);
    expect(() => validateAudioProject({ ...project, clips: [{ id: "bad", name: "missing", assetId: "no", trackId: "no", positionUs: 0, sourceStartUs: 0, sourceEndUs: 1, gain: 1, playbackRate: 1, fadeInUs: 0, fadeOutUs: 0, effects: [] }] })).toThrow(/missing asset or track/);
  });
});
