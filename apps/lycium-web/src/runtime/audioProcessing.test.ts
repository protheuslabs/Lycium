import { describe, expect, it } from "vitest";
import { chunkMonoAudio, normalizePeak, resampleLinearMono } from "./audioProcessing";

describe("audioProcessing primitive (SVC-03)", () => {
  it("resamples mono PCM cleanly and normalizes peak amplitude", () => {
    const src = new Float32Array([0, 0.25, 0.5, 0.25, 0]);
    const resampled = resampleLinearMono(src, 32_000, 16_000);
    expect(resampled.length).toBe(3);
    const norm = normalizePeak(new Float32Array([0.1, -0.5, 0.2]), 0.95);
    expect(Math.abs(norm[1]!)).toBeCloseTo(0.95, 4);
  });

  it("chunks long audio into overlapping windows with accurate start times", () => {
    const tenSec = new Float32Array(16_000 * 10);
    const chunks = chunkMonoAudio(tenSec, 16_000, 4, 1);
    expect(chunks.map(c => c.startSec)).toEqual([0, 3, 6]);
  });
});
