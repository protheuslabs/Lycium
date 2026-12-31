export type AmbientMix = Record<string, number>;
export type AmbientPresets = Record<string, AmbientMix>;
export type AmbientNoiseColor = "white" | "pink" | "brown";
export const AMBIENT_NOISE_COLORS: Record<string, AmbientNoiseColor> = {
  Rain: "white",
  Thunder: "brown",
  Fireplace: "pink",
  Forest: "pink",
  Ocean: "brown",
  "Café": "pink",
  "White noise": "white",
  "Pink noise": "pink",
  "Brown noise": "brown",
};

export function generateAmbientNoise(color: AmbientNoiseColor, length: number, random: () => number = Math.random): Float32Array {
  const samples = new Float32Array(Math.max(0, Math.floor(length)));
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, brown = 0;
  for (let index = 0; index < samples.length; index++) {
    const white = random() * 2 - 1;
    if (color === "white") {
      samples[index] = white;
    } else if (color === "brown") {
      brown = (brown + 0.02 * white) / 1.02;
      samples[index] = brown * 3.5;
    } else {
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      b6 = white * 0.115926;
      samples[index] = pink * 0.11;
    }
  }
  return samples;
}

export function setAmbientLevel(mix: AmbientMix, sound: string, level: number): AmbientMix {
  return { ...mix, [sound]: Math.min(100, Math.max(0, Math.round(level))) };
}
export function saveAmbientPreset(presets: AmbientPresets, name: string, mix: AmbientMix): AmbientPresets {
  const key = name.trim();
  return key ? { ...presets, [key]: { ...mix } } : presets;
}
export function stopAmbientMix(mix: AmbientMix): AmbientMix {
  return Object.fromEntries(Object.keys(mix).map(sound => [sound, 0]));
}

export function removeAmbientPreset(presets: AmbientPresets, name: string): AmbientPresets {
  if (!Object.hasOwn(presets, name)) return presets;
  return Object.fromEntries(Object.entries(presets).filter(([key]) => key !== name));
}
