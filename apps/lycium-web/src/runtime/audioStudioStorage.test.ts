import { describe, expect, it } from "vitest";
import { addAudioAsset, createAudioClip, createAudioTrack, createEmptyAudioProject, type AudioAsset } from "./audioStudioModel";
import { createAudioProjectArchive, readAudioProjectArchive } from "./audioStudioStorage";

describe("Audio Studio project archives", () => {
  it("backs up and restores the project document with its original asset bytes", async () => {
    const bytes = Uint8Array.from([0, 1, 2, 3, 127, 128, 254, 255]);
    const source = new Blob([bytes.buffer as ArrayBuffer], { type: "audio/wav" });
    const asset: AudioAsset = {
      id: "asset-test-1", fileName: "voice recording.wav", mediaType: source.type, byteLength: source.size,
      durationUs: 1_000_000, sampleRate: 48_000, channelCount: 1,
      waveform: { sampleRate: 48_000, durationSeconds: 1, channels: [{ min: [-.75], max: [.75] }] },
      importedAt: "2026-01-01T00:00:00.000Z",
    };
    let project = addAudioAsset(createEmptyAudioProject("project-test", "Session"), asset);
    project = createAudioTrack(project, "track-test", "Narration");
    project = createAudioClip(project, { id: "clip-test", assetId: asset.id, trackId: "track-test", positionUs: 250_000, fadeInUs: 100_000 });

    const archive = await createAudioProjectArchive(project, new Map([[asset.id, source]]));
    const restored = await readAudioProjectArchive(new File([archive], "session.lycium-audio.zip"));

    expect(restored.project).toEqual(project);
    expect(restored.assets.get(asset.id)?.type).toBe("audio/wav");
    expect(new Uint8Array(await restored.assets.get(asset.id)!.arrayBuffer())).toEqual(bytes);
  });
});
