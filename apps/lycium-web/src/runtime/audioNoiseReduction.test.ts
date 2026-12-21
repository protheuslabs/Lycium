import { describe, expect, it } from "vitest";
import { reduceStationaryNoise } from "./audioNoiseReduction";

describe("stationary noise reduction", () => {
  it("leaves input untouched and attenuates stationary noise", () => {
    let seed = 123;
    const input = Float32Array.from({ length: 24000 }, () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed / 4294967296 - .5) * .1; });
    const original = input.slice();
    const output = reduceStationaryNoise({ sampleRate: 24000, channels: [input] }, .8).channels[0]!;
    const energy = (data: Float32Array) => data.reduce((sum, x) => sum + x*x, 0);
    expect(energy(output)).toBeLessThan(energy(input) * .7);
    expect(input).toEqual(original);
    expect(output.length).toBe(input.length);
  });
  it("rejects invalid strength and bypasses at zero", () => {
    const source = { sampleRate: 24000, channels: [Float32Array.of(1, .2, -.1)] };
    expect(reduceStationaryNoise(source, 0).channels[0]).toEqual(source.channels[0]);
    expect(() => reduceStationaryNoise(source, 2)).toThrow();
  });
});
