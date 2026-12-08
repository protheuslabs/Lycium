import { describe, expect, it } from "vitest";
import { getAdaptiveNarrationBufferSize } from "./lectureNarrationBuffer";

describe("getAdaptiveNarrationBufferSize", () => {
  it("keeps two segments ahead when generation is faster than playback", () => {
    expect(getAdaptiveNarrationBufferSize(1_000, 5, 1)).toBe(2);
  });

  it("buffers farther ahead when measured generation is slower than playback", () => {
    expect(getAdaptiveNarrationBufferSize(8_000, 4, 1)).toBe(4);
  });

  it("accounts for faster playback and caps the queue", () => {
    expect(getAdaptiveNarrationBufferSize(8_000, 4, 2)).toBe(2);
    expect(getAdaptiveNarrationBufferSize(90_000, 3, 0.75)).toBe(8);
  });

  it("uses the conservative default without a valid measurement", () => {
    expect(getAdaptiveNarrationBufferSize(Number.NaN, 0, 1)).toBe(2);
  });
});
