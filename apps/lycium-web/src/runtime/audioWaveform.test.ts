import { describe, expect, it } from "vitest";
import { buildAudioWaveformEnvelope, buildSpeechWaveformPeaks } from "./audioWaveform";

describe("shared audio waveform envelope", () => {
  it("preserves positive and negative peaks in each stereo channel", () => {
    const envelope = buildAudioWaveformEnvelope([
      Float32Array.from([0, 0.5, -0.8, 0]),
      Float32Array.from([0, -0.25, 0.9, 0]),
    ], 48_000, 2);
    expect(envelope.durationSeconds).toBe(4 / 48_000);
    expect(envelope.channels).toHaveLength(2);
    expect(envelope.channels[0]?.min[0]).toBe(0);
    expect(envelope.channels[0]?.max[0]).toBeCloseTo(0.5);
    expect(envelope.channels[0]?.min[1]).toBeCloseTo(-0.8);
    expect(envelope.channels[0]?.max[1]).toBe(0);
    expect(envelope.channels[1]?.min[0]).toBeCloseTo(-0.25);
    expect(envelope.channels[1]?.max[0]).toBe(0);
    expect(envelope.channels[1]?.min[1]).toBe(0);
    expect(envelope.channels[1]?.max[1]).toBeCloseTo(0.9);
    expect([...buildSpeechWaveformPeaks(envelope)]).toHaveLength(2);
    expect(buildSpeechWaveformPeaks(envelope)[1]).toBeGreaterThan(buildSpeechWaveformPeaks(envelope)[0]!);
  });

  it("bounds the cache size and represents empty decoded audio safely", () => {
    const empty = buildAudioWaveformEnvelope([new Float32Array(0)], 44_100);
    expect(empty.channels[0]).toEqual({ min: [], max: [] });
    const bounded = buildAudioWaveformEnvelope([new Float32Array(100)], 44_100, 100_000);
    expect(bounded.channels[0]?.min).toHaveLength(16_384);
  });

  it("rejects invalid rates or misaligned channels", () => {
    expect(() => buildAudioWaveformEnvelope([new Float32Array(4)], 0)).toThrow(/sample rate/);
    expect(() => buildAudioWaveformEnvelope([new Float32Array(4), new Float32Array(3)], 48_000)).toThrow(/equal sample counts/);
  });
});
