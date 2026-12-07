export type AmbientMix = Record<string, number>;
export type AmbientPresets = Record<string, AmbientMix>;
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
