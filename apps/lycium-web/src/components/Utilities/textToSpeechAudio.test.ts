import { describe, expect, it } from "vitest";
import { assembleMp3, assembleWav, buildId3v2Tag, inspectWaveBlob } from "./textToSpeechAudio";
import {
  flattenSectionSegments,
  invalidateSectionsForSettingsChange,
  reconcileSpeechSections,
  sectionStartDurationSeconds,
} from "./textToSpeechSections";

function makeSineFloatWav(sampleRate = 24_000, durationSec = 0.25, freqHz = 440): Blob {
  const frames = Math.floor(sampleRate * durationSec);
  const dataLength = frames * 4;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);
  const writeTag = (offset: number, tag: string) => {
    for (let i = 0; i < 4; i += 1) view.setUint8(offset + i, tag.charCodeAt(i));
  };
  writeTag(0, "RIFF");
  view.setUint32(4, 36 + dataLength, true);
  writeTag(8, "WAVE");
  writeTag(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 3, true); // IEEE float32
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 32, true);
  writeTag(36, "data");
  view.setUint32(40, dataLength, true);
  for (let i = 0; i < frames; i += 1) {
    const sample = 0.25 * Math.sin((2 * Math.PI * freqHz * i) / sampleRate);
    view.setFloat32(44 + i * 4, sample, true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}

describe("speech audio assembly and MP3 export", () => {
  it("assembles multi-segment WAV containers preserving sample format and total duration", async () => {
    const a = makeSineFloatWav(24_000, 0.2);
    const b = makeSineFloatWav(24_000, 0.3);
    const combined = await assembleWav([a, b]);
    const meta = await inspectWaveBlob(combined);
    expect(meta.sampleRate).toBe(24_000);
    expect(meta.channels).toBe(1);
    expect(meta.format).toBe(3);
    expect(meta.durationSeconds).toBeCloseTo(0.5, 4);
  });

  it("encodes valid ID3v2.3 metadata headers and MP3 frames at selectable bitrates", async () => {
    const tag = buildId3v2Tag({
      title: "Chapter 1",
      artist: "Kokoro · Bella",
      album: "Lycium Speech Studio",
      durationSeconds: 1.5,
    });
    expect(String.fromCharCode(tag[0]!, tag[1]!, tag[2]!)).toBe("ID3");
    expect(tag[3]).toBe(3);
    const synchsafeSize = ((tag[6]! & 0x7f) << 21) | ((tag[7]! & 0x7f) << 14) | ((tag[8]! & 0x7f) << 7) | (tag[9]! & 0x7f);
    expect(tag.byteLength).toBe(10 + synchsafeSize);
    const tagText = new TextDecoder("utf-8").decode(tag);
    expect(tagText).toContain("TIT2");
    expect(tagText).toContain("TPE1");
    expect(tagText).toContain("TALB");
    expect(tagText).toContain("TLEN");

    const sampleA = makeSineFloatWav(24_000, 0.3);
    const sampleB = makeSineFloatWav(24_000, 0.3);
    const low = await assembleMp3([sampleA, sampleB], {
      kbps: 96,
      metadata: { title: "Lecture Intro", artist: "Bella" },
    });
    const high = await assembleMp3([sampleA, sampleB], {
      kbps: 256,
      metadata: { title: "Lecture Intro", artist: "Bella" },
    });

    expect(low.type).toBe("audio/mpeg");
    expect(high.size).toBeGreaterThan(low.size);

    const bytes = new Uint8Array(await low.arrayBuffer());
    expect(String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!)).toBe("ID3");
    const id3Size = 10 + (((bytes[6]! & 0x7f) << 21) | ((bytes[7]! & 0x7f) << 14) | ((bytes[8]! & 0x7f) << 7) | (bytes[9]! & 0x7f));
    // First MPEG audio frame sync after ID3 header (11-bit sync word = 0xFFE0)
    expect(bytes[id3Size]).toBe(0xff);
    expect((bytes[id3Size + 1]! & 0xe0)).toBe(0xe0);
  });
});

describe("speech studio section-level tracking", () => {
  it("preserves generated audio on untouched paragraphs and marks edited paragraphs modified", () => {
    const initial = reconcileSpeechSections([], "Paragraph one.\n\nParagraph two.\n\nParagraph three.");
    expect(initial.map(s => s.status)).toEqual(["pending", "pending", "pending"]);

    const blob1 = new Blob(["audio-1"], { type: "audio/wav" });
    const blob2 = new Blob(["audio-2"], { type: "audio/wav" });
    const blob3 = new Blob(["audio-3"], { type: "audio/wav" });
    const generated = initial.map((section, idx) => ({
      ...section,
      status: "generated" as const,
      hadGeneratedAudio: true,
      chunks: section.chunks.map(chunk => ({
        ...chunk,
        status: "ready" as const,
        audio: [blob1, blob2, blob3][idx],
        durationSeconds: idx + 1,
      })),
    }));

    const afterEdit = reconcileSpeechSections(generated, "Paragraph one.\n\nParagraph two revised.\n\nParagraph three.\n\nBrand new fourth.");
    expect(afterEdit.map(s => s.status)).toEqual(["generated", "modified", "generated", "pending"]);
    expect(afterEdit[0]!.chunks[0]!.audio).toBe(blob1);
    expect(afterEdit[2]!.chunks[0]!.audio).toBe(blob3);
    expect(afterEdit[1]!.chunks[0]!.audio).toBeUndefined();
    expect(sectionStartDurationSeconds(afterEdit, 2)).toBe(1);
    expect(flattenSectionSegments(afterEdit)).toHaveLength(4);

    const invalidated = invalidateSectionsForSettingsChange(afterEdit);
    expect(invalidated.map(s => s.status)).toEqual(["modified", "modified", "modified", "pending"]);
  });
});
