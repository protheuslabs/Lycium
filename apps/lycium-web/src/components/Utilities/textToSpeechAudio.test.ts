import { describe, expect, it } from "vitest";
import { assembleWav } from "./textToSpeechAudio";

function floatWave(samples: number[], sampleRate = 24_000) {
  const buffer = new ArrayBuffer(44 + samples.length * 4);
  const view = new DataView(buffer);
  const tag = (offset: number, text: string) => { for (let index = 0; index < text.length; index += 1) view.setUint8(offset + index, text.charCodeAt(index)); };
  tag(0, "RIFF"); view.setUint32(4, 36 + samples.length * 4, true); tag(8, "WAVE");
  tag(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 3, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 4, true); view.setUint16(32, 4, true); view.setUint16(34, 32, true);
  tag(36, "data"); view.setUint32(40, samples.length * 4, true);
  samples.forEach((sample, index) => view.setFloat32(44 + index * 4, sample, true));
  return new Blob([buffer], { type: "audio/wav" });
}

describe("long-form WAV assembly", () => {
  it("rebuilds one valid WAV header and appends the decoded PCM sample payloads", async () => {
    const result = await assembleWav([floatWave([.25, -.25]), floatWave([.5])]);
    const buffer = await result.arrayBuffer();
    const view = new DataView(buffer);
    expect(result.type).toBe("audio/wav");
    expect(String.fromCharCode(...new Uint8Array(buffer.slice(0, 4)))).toBe("RIFF");
    expect(view.getUint32(4, true)).toBe(buffer.byteLength - 8);
    expect(view.getUint32(24, true)).toBe(24_000);
    expect(view.getUint32(40, true)).toBe(12);
    expect([view.getFloat32(44, true), view.getFloat32(48, true), view.getFloat32(52, true)]).toEqual([.25, -.25, .5]);
  });

  it("rejects mixed formats instead of concatenating incompatible audio", async () => {
    await expect(assembleWav([floatWave([0]), floatWave([0], 22_050)])).rejects.toThrow(/different WAV formats/);
    await expect(assembleWav([])).rejects.toThrow(/Generate speech/);
  });
});
