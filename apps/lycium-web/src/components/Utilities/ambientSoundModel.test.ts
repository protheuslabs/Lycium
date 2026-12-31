import { describe, expect, it } from "vitest";
import { AMBIENT_NOISE_COLORS, generateAmbientNoise, removeAmbientPreset, saveAmbientPreset, setAmbientLevel, stopAmbientMix } from "./ambientSoundModel";

describe("ambient sound mix model", () => {
  it("sets an independent clamped volume for one source", () => {
    const mix = setAmbientLevel({ Rain: 30, Ocean: 55 }, "Rain", 130);
    expect(mix).toEqual({ Rain: 100, Ocean: 55 });
    expect(setAmbientLevel(mix, "Rain", -4).Rain).toBe(0);
  });
  it("saves a named snapshot without mutating the source mix", () => {
    const mix = { Rain: 40, "Brown noise": 12 };
    const presets = saveAmbientPreset({}, "Rainy Study", mix);
    expect(presets["Rainy Study"]).toEqual(mix);
    expect(saveAmbientPreset(presets, "  ", mix)).toBe(presets);
  });
  it("stops all sources while retaining their controls", () => {
    expect(stopAmbientMix({ Rain: 40, Ocean: 65 })).toEqual({ Rain: 0, Ocean: 0 });
  });

  it("generates distinct deterministic white, pink, and brown noise buffers", () => {
    const seeded = () => {
      let value = 17;
      return () => {
        value = (value * 48271) % 2147483647;
        return value / 2147483647;
      };
    };
    const white = generateAmbientNoise("white", 128, seeded());
    const pink = generateAmbientNoise("pink", 128, seeded());
    const brown = generateAmbientNoise("brown", 128, seeded());

    expect(white).toHaveLength(128);
    expect([...pink]).not.toEqual([...white]);
    expect([...brown]).not.toEqual([...pink]);
    expect([...white, ...pink, ...brown].every(Number.isFinite)).toBe(true);
    expect(AMBIENT_NOISE_COLORS.Rain).toBe("white");
    expect(AMBIENT_NOISE_COLORS.Thunder).toBe("brown");
    expect(AMBIENT_NOISE_COLORS["Brown noise"]).toBe("brown");
    expect(generateAmbientNoise("pink", 128, seeded())).toEqual(pink);
  });

  it("keeps generated layer samples finite and below full-scale clipping", () => {
    for (const color of ["white", "pink", "brown"] as const) {
      let state = 91;
      const samples = generateAmbientNoise(color, 48_000, () => { state = (state * 48271) % 2147483647; return state / 2147483647; });
      expect([...samples].every(sample => Number.isFinite(sample) && Math.abs(sample) < 1)).toBe(true);
    }
  });
});

it("removes only the selected saved mix without modifying active or unrelated presets", () => {
  const presets = { Rainy: { Rain: 35 }, Forest: { Forest: 50 } };
  expect(removeAmbientPreset(presets,"Rainy")).toEqual({ Forest: { Forest: 50 } });
  expect(presets.Rainy.Rain).toBe(35);
  expect(removeAmbientPreset(presets,"missing")).toBe(presets);
});
