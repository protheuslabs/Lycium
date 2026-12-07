import { describe, expect, it } from "vitest";
import { saveAmbientPreset, setAmbientLevel, stopAmbientMix } from "./ambientSoundModel";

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
});
