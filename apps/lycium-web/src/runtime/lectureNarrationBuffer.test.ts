import { describe, expect, it } from "vitest";
import { getNarrationRealTimeFactor, getTargetBufferedAudioSeconds } from "./lectureNarrationBuffer";

describe("narration buffering throughput", () => {
  it("measures real-time factor against playback rate", () => {
    expect(getNarrationRealTimeFactor(8_000, 4, 1)).toBe(2);
    expect(getNarrationRealTimeFactor(8_000, 4, 2)).toBe(4);
  });

  it("keeps a twelve second base buffer when generation is faster than playback", () => {
    expect(getTargetBufferedAudioSeconds(0.25, 1)).toBe(12);
  });

  it("increases ready audio as measured generation falls behind, including faster playback", () => {
    expect(getTargetBufferedAudioSeconds(2, 1)).toBe(24);
    expect(getTargetBufferedAudioSeconds(4, 2)).toBe(48);
    expect(getTargetBufferedAudioSeconds(10, 1)).toBe(60);
  });

  it("uses a conservative default without a valid measurement", () => {
    expect(getTargetBufferedAudioSeconds(Number.NaN, 1)).toBe(12);
    expect(getNarrationRealTimeFactor(1_000, 0, 1)).toBeNull();
  });
});
