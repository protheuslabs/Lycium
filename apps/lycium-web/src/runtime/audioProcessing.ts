export type AudioChunk = {
  index: number;
  startSec: number;
  samples: Float32Array;
};

/** Linearly resamples mono Float32 PCM from `fromRate` to `toRate` (default 16 kHz for Whisper). */
export function resampleLinearMono(samples: Float32Array, fromRate: number, toRate = 16_000): Float32Array {
  if (fromRate === toRate || samples.length === 0) return samples;
  const ratio = fromRate / toRate;
  const outLength = Math.max(1, Math.round(samples.length / ratio));
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i += 1) {
    const srcPos = i * ratio;
    const i0 = Math.floor(srcPos);
    const i1 = Math.min(samples.length - 1, i0 + 1);
    const frac = srcPos - i0;
    out[i] = samples[i0]! * (1 - frac) + samples[i1]! * frac;
  }
  return out;
}

/** Peak-normalizes audio to targetPeak (default 0.95) to avoid clipping or quiet mics. */
export function normalizePeak(samples: Float32Array, targetPeak = 0.95): Float32Array {
  let maxAbs = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const abs = Math.abs(samples[i]!);
    if (abs > maxAbs) maxAbs = abs;
  }
  if (maxAbs < 1e-6) return samples;
  const gain = targetPeak / maxAbs;
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) out[i] = samples[i]! * gain;
  return out;
}

/** Splits long mono audio into overlapping windows (default 30s chunks with 2s overlap). */
export function chunkMonoAudio(
  samples: Float32Array,
  sampleRate = 16_000,
  chunkSeconds = 30,
  overlapSeconds = 2,
): AudioChunk[] {
  const chunkLen = Math.max(sampleRate, Math.round(chunkSeconds * sampleRate));
  const stepLen = Math.max(sampleRate, chunkLen - Math.round(overlapSeconds * sampleRate));
  const chunks: AudioChunk[] = [];
  for (let offset = 0, index = 0; offset < samples.length; offset += stepLen, index += 1) {
    const slice = samples.subarray(offset, Math.min(samples.length, offset + chunkLen));
    chunks.push({ index, startSec: offset / sampleRate, samples: slice });
    if (offset + chunkLen >= samples.length) break;
  }
  return chunks;
}

/** Decodes a browser audio Blob/File to normalized 16 kHz mono Float32Array. */
export async function decodeAudioBlobToMono16k(blob: Blob): Promise<{ samples: Float32Array; durationSeconds: number }> {
  const AudioCtx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) throw new Error("Web Audio API is unavailable in this browser.");
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    const length = decoded.length;
    const mono = new Float32Array(length);
    const channels = decoded.numberOfChannels;
    for (let ch = 0; ch < channels; ch += 1) {
      const data = decoded.getChannelData(ch);
      for (let i = 0; i < length; i += 1) mono[i]! += data[i]! / channels;
    }
    const resampled = resampleLinearMono(mono, decoded.sampleRate, 16_000);
    return { samples: normalizePeak(resampled), durationSeconds: decoded.duration };
  } finally {
    await ctx.close();
  }
}
