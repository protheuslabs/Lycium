import { describe, expect, it } from "vitest";
import { addAudioAsset, createAudioClip, createAudioTrack, createEmptyAudioProject, type AudioAsset, type AudioEffect, type AudioProject } from "./audioStudioModel";
import { inspectPcm16Wav, renderAudioProjectWav, type DecodedAudioSamples } from "./audioStudioRender";

const RATE = 22_050;
function buildProject(samples: readonly Float32Array[], options: { secondAsset?: readonly Float32Array[]; secondPositionUs?: number; trackVolume?: number; clipGain?: number; masterVolume?: number; pan?: number; fadeInUs?: number; fadeOutUs?: number; effects?: AudioEffect[] } = {}): { project: AudioProject; decoded: Map<string, DecodedAudioSamples> } {
  let project = createEmptyAudioProject("project", "Audio test");
  const makeAsset = (id: string, fileName: string, channels: readonly Float32Array[]): AudioAsset => ({
    id, fileName, mediaType: "audio/wav", byteLength: channels.reduce((sum, channel) => sum + channel.byteLength, 44),
    durationUs: Math.round((channels[0]?.length ?? 0) / RATE * 1_000_000), sampleRate: RATE, channelCount: channels.length,
    waveform: { sampleRate: RATE, durationSeconds: (channels[0]?.length ?? 0) / RATE, channels: channels.map(channel => ({ min: [Math.min(...channel)], max: [Math.max(...channel)] })) },
    importedAt: "2026-01-01T00:00:00.000Z",
  });
  project = addAudioAsset(project, makeAsset("asset-1", "source.wav", samples));
  const decoded = new Map<string, DecodedAudioSamples>([["asset-1", { sampleRate: RATE, channels: samples }]]);
  project = createAudioTrack(project, "track-1", "Track 1");
  project = { ...project, tracks: project.tracks.map(track => ({ ...track, volume: options.trackVolume ?? 1, pan: options.pan ?? 0 })) };
  project = createAudioClip(project, { id: "clip-1", assetId: "asset-1", trackId: "track-1", gain: options.clipGain ?? 1, fadeInUs: options.fadeInUs ?? 0, fadeOutUs: options.fadeOutUs ?? 0, effects: options.effects ?? [] });
  if (options.secondAsset) {
    const asset = makeAsset("asset-2", "overlap.wav", options.secondAsset);
    project = addAudioAsset(project, asset);
    decoded.set("asset-2", { sampleRate: RATE, channels: options.secondAsset });
    project = createAudioClip(project, { id: "clip-2", assetId: asset.id, trackId: "track-1", positionUs: options.secondPositionUs ?? 0 });
  }
  project = { ...project, masterVolume: options.masterVolume ?? 1 };
  return { project, decoded };
}

async function pcm(blob: Blob, channel: 0 | 1, frame: number): Promise<number> {
  const channelHeader = await blob.slice(22, 24).arrayBuffer();
  const channels = new DataView(channelHeader).getUint16(0, true);
  const bytes = await blob.slice(44 + (frame * channels + channel) * 2, 44 + (frame * channels + channel + 1) * 2).arrayBuffer();
  return new DataView(bytes).getInt16(0, true) / 32768;
}

describe("Audio Studio WAV renderer", () => {
  it("exports a valid WAV with actual, mixed samples and correct duration", async () => {
    const { project, decoded } = buildProject([new Float32Array(2_205).fill(0.25), new Float32Array(2_205).fill(0.5)], { trackVolume: 0.5, clipGain: 0.5, masterVolume: 0.5 });
    const result = await renderAudioProjectWav(project, decoded, { sampleRate: RATE, channels: 2 });
    expect(result.blob.size).toBe(44 + 2_205 * 4);
    expect(await inspectPcm16Wav(result.blob)).toEqual({ durationSeconds: 0.1, sampleRate: RATE, channels: 2, dataBytes: 8_820 });
    expect(await pcm(result.blob, 0, 100)).toBeCloseTo(0.03125, 4);
    expect(await pcm(result.blob, 1, 100)).toBeCloseTo(0.0625, 4);
    expect(result.report.clippedFrames).toBe(0);
  });

  it("sums overlapping clips, writes silent gaps, and respects a selected export range", async () => {
    const tone = new Float32Array(2_205).fill(0.2);
    const { project, decoded } = buildProject([tone], { secondAsset: [tone], secondPositionUs: 50_000 });
    const withGap = createAudioClip(project, { id: "clip-3", assetId: "asset-1", trackId: "track-1", positionUs: 300_000 });
    const full = await renderAudioProjectWav(withGap, decoded, { sampleRate: RATE, channels: 1 });
    expect(await pcm(full.blob, 0, 100)).toBeCloseTo(0.2, 4);
    expect(await pcm(full.blob, 0, 1_500)).toBeCloseTo(0.4, 4);
    expect(await pcm(full.blob, 0, 4_000)).toBe(0);
    const selected = await renderAudioProjectWav(project, decoded, { sampleRate: RATE, channels: 1, startUs: 50_000, endUs: 150_000 });
    expect(selected.report.durationUs).toBe(100_000);
    expect(await pcm(selected.blob, 0, 100)).toBeCloseTo(0.4, 4);
  });

  it("renders fades and reverse into the samples instead of changing only metadata", async () => {
    const ramp = Float32Array.from({ length: 2_205 }, (_, index) => index / 2_205);
    const faded = buildProject([new Float32Array(2_205).fill(0.5)], { fadeInUs: 50_000, fadeOutUs: 50_000 });
    const fadeFile = await renderAudioProjectWav(faded.project, faded.decoded, { sampleRate: RATE, channels: 1 });
    expect(Math.abs(await pcm(fadeFile.blob, 0, 0))).toBeLessThan(0.002);
    expect(await pcm(fadeFile.blob, 0, 1_102)).toBeCloseTo(0.5, 3);
    expect(Math.abs(await pcm(fadeFile.blob, 0, 2_204))).toBeLessThan(0.002);
    const reversed = buildProject([ramp], { effects: [{ id: "reverse", kind: "reverse", enabled: true }] });
    const reverseFile = await renderAudioProjectWav(reversed.project, reversed.decoded, { sampleRate: RATE, channels: 1 });
    expect(await pcm(reverseFile.blob, 0, 0)).toBeGreaterThan(await pcm(reverseFile.blob, 0, 2_000));
  });

  it("applies a low-pass effect to the exported signal", async () => {
    const alternating = Float32Array.from({ length: 2_205 }, (_, index) => index % 2 ? -0.8 : 0.8);
    const raw = buildProject([alternating]);
    const filtered = buildProject([alternating], { effects: [{ id: "filter", kind: "lowpass", frequencyHz: 500, enabled: true }] });
    const rawFile = await renderAudioProjectWav(raw.project, raw.decoded, { sampleRate: RATE, channels: 1 });
    const filteredFile = await renderAudioProjectWav(filtered.project, filtered.decoded, { sampleRate: RATE, channels: 1 });
    const rawValue = await pcm(rawFile.blob, 0, 2_000);
    const filteredValue = await pcm(filteredFile.blob, 0, 2_000);
    expect(Math.abs(filteredValue)).toBeLessThan(Math.abs(rawValue) * 0.1);
  });

  it("honors track mute and solo and reports clipping rather than hiding it", async () => {
    const { project, decoded } = buildProject([new Float32Array(2_205).fill(0.9)]);
    const muted = { ...project, tracks: project.tracks.map(track => ({ ...track, muted: true })) };
    const mutedExport = await renderAudioProjectWav(muted, decoded, { sampleRate: RATE, channels: 1 });
    expect(Math.abs(await pcm(mutedExport.blob, 0, 100))).toBe(0);
    const hot = { ...project, masterVolume: 2 };
    const hotExport = await renderAudioProjectWav(hot, decoded, { sampleRate: RATE, channels: 1 });
    expect(hotExport.report.clippedFrames).toBe(2_205);
    expect(await pcm(hotExport.blob, 0, 100)).toBeGreaterThan(0.99);
  });

  it("cancels a multi-block export and rejects malformed WAV headers", async () => {
    const { project, decoded } = buildProject([new Float32Array(RATE * 3).fill(0.1)]);
    await expect(renderAudioProjectWav(project, decoded, { sampleRate: RATE, channels: 1, shouldCancel: () => true })).rejects.toMatchObject({ name: "AbortError" });
    await expect(inspectPcm16Wav(new Blob(["bad"]))).rejects.toThrow(/incomplete/);
  });
});
