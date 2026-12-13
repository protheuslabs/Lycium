/** Small, serializable min/max envelopes shared by audio editing and speech playback. */
export type AudioWaveformChannel = { min: number[]; max: number[] };
export type AudioWaveformEnvelope = {
  sampleRate: number;
  durationSeconds: number;
  channels: AudioWaveformChannel[];
};

/**
 * Reduces decoded PCM into min/max buckets. A bucket spans enough samples to
 * cover the visible waveform at ordinary zoom levels; callers may cap the
 * number of buckets before persisting the result.
 */
export function buildAudioWaveformEnvelope(
  channelSamples: readonly Float32Array[],
  sampleRate: number,
  requestedBuckets?: number,
): AudioWaveformEnvelope {
  if (!Number.isFinite(sampleRate) || sampleRate <= 0) throw new Error("Waveform sample rate must be positive.");
  const length = channelSamples[0]?.length ?? 0;
  if (channelSamples.some(channel => channel.length !== length)) throw new Error("Waveform channels must have equal sample counts.");
  const bucketCount = length === 0 ? 0 : Math.max(1, Math.min(16_384, Math.floor(requestedBuckets ?? Math.ceil(length / 256))));
  const channels = channelSamples.map(samples => {
    const min = new Array<number>(bucketCount).fill(0);
    const max = new Array<number>(bucketCount).fill(0);
    for (let bucket = 0; bucket < bucketCount; bucket += 1) {
      const start = Math.floor(bucket * length / bucketCount);
      const end = Math.max(start + 1, Math.floor((bucket + 1) * length / bucketCount));
      let low = 1;
      let high = -1;
      for (let index = start; index < end && index < length; index += 1) {
        const sample = samples[index] ?? 0;
        if (sample < low) low = sample;
        if (sample > high) high = sample;
      }
      min[bucket] = low === 1 && high === -1 ? 0 : low;
      max[bucket] = low === 1 && high === -1 ? 0 : high;
    }
    return { min, max };
  });
  return { sampleRate, durationSeconds: length / sampleRate, channels };
}

export function buildSpeechWaveformPeaks(envelope: AudioWaveformEnvelope): Float32Array {
  const bucketCount = envelope.channels[0]?.min.length ?? 0;
  const peaks = new Float32Array(bucketCount);
  for (let bucket = 0; bucket < bucketCount; bucket += 1) {
    let peak = 0;
    let squareSum = 0;
    let count = 0;
    for (const channel of envelope.channels) {
      const low = channel.min[bucket] ?? 0;
      const high = channel.max[bucket] ?? 0;
      peak = Math.max(peak, Math.abs(low), Math.abs(high));
      squareSum += (low * low + high * high) / 2;
      count += 1;
    }
    peaks[bucket] = Math.min(1, Math.max(peak * 0.72, Math.sqrt(squareSum / Math.max(1, count)) * 1.18));
  }
  return peaks;
}
