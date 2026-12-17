import FFT from "fft.js";
import type { DecodedAudioSamples } from "./audioStudioRender";

export const NOISE_REDUCTION_MAX_SECONDS = 60;

// A spectral gate estimates stationary noise from the first 200 ms. Use a
// quiet lead-in for best results. Overlap-add preserves the original timing.
export function reduceStationaryNoise(source: DecodedAudioSamples, strength: number): DecodedAudioSamples {
  if (!Number.isFinite(strength) || strength < 0 || strength > 1) throw new Error("Noise reduction strength must be between 0 and 1.");
  const length = source.channels[0]?.length ?? 0;
  if (length > source.sampleRate * NOISE_REDUCTION_MAX_SECONDS) throw new Error("Noise reduction supports source files up to 60 seconds. Import a shorter selection.");
  if (!length || !strength) return { ...source, channels: source.channels.map(channel => channel.slice()) };
  const size = 1024, hop = size / 2;
  const fft = new FFT(size);
  const window = Float64Array.from({ length: size }, (_, i) => Math.sin(Math.PI * (i + .5) / size));
  const channels = source.channels.map(input => {
    const output = new Float32Array(input.length);
    const weights = new Float32Array(input.length);
    const frame = new Float64Array(size);
    const spectrum = fft.createComplexArray();
    const restored = fft.createComplexArray();
    const floor = new Float64Array(size / 2 + 1);
    const profileFrames = Math.max(1, Math.floor(source.sampleRate * .2 / hop));
    const read = (start: number) => {
      for (let i = 0; i < size; i++) frame[i] = (input[start + i] ?? 0) * window[i]!;
      fft.realTransform(spectrum, frame);
    };
    for (let n = 0; n < profileFrames; n++) {
      read(n * hop);
      for (let k = 0; k <= size / 2; k++) floor[k]! += Math.hypot(spectrum[2*k]!, spectrum[2*k+1]!) / profileFrames;
    }
    for (let start = -hop; start < input.length; start += hop) {
      read(start);
      for (let k = 0; k <= size / 2; k++) {
        const magnitude = Math.hypot(spectrum[2*k]!, spectrum[2*k+1]!);
        const gain = Math.max(1 - .95 * strength, 1 - strength * floor[k]! / Math.max(magnitude, 1e-12));
        spectrum[2*k]! *= gain; spectrum[2*k+1]! *= gain;
      }
      fft.completeSpectrum(spectrum);
      fft.inverseTransform(restored, spectrum);
      for (let i = 0; i < size; i++) {
        const at = start + i;
        if (at < 0 || at >= input.length) continue;
        output[at]! += restored[2*i]! * window[i]!;
        weights[at]! += window[i]! ** 2;
      }
    }
    for (let i = 0; i < output.length; i++) if (weights[i]! > 0) output[i]! /= weights[i]!;
    return output;
  });
  return { sampleRate: source.sampleRate, channels };
}
