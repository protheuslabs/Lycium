export const INITIAL_NARRATION_BUFFER_SECONDS = 5;
export const BASE_NARRATION_BUFFER_SECONDS = 12;
export const MAX_NARRATION_BUFFER_SECONDS = 60;

/** Inference time per second of audible output, adjusted for playback speed. */
export function getNarrationRealTimeFactor(generationMs: number, audioDurationSeconds: number, playbackRate = 1) {
  if (!Number.isFinite(generationMs) || generationMs < 0 || !Number.isFinite(audioDurationSeconds) || audioDurationSeconds <= 0 || !Number.isFinite(playbackRate) || playbackRate <= 0) return null;
  return generationMs * playbackRate / (audioDurationSeconds * 1000);
}

/**
 * Pick a buffer horizon from measured throughput. Faster playback increases the
 * amount of audio kept ready because it consumes the same generated audio faster.
 */
export function getTargetBufferedAudioSeconds(realTimeFactor: number | null, playbackRate: number) {
  if (!Number.isFinite(realTimeFactor) || realTimeFactor === null || realTimeFactor < 0 || !Number.isFinite(playbackRate) || playbackRate <= 0) return BASE_NARRATION_BUFFER_SECONDS;
  return Math.max(BASE_NARRATION_BUFFER_SECONDS, Math.min(MAX_NARRATION_BUFFER_SECONDS, Math.ceil(BASE_NARRATION_BUFFER_SECONDS * Math.max(1, realTimeFactor))));
}

/** Estimate only for scheduling upcoming work; synchronization uses measured audio duration. */
export function estimateSpeechDurationSeconds(text: string) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, words / 2.5);
}
