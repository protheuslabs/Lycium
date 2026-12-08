export const MIN_NARRATION_BUFFER_SEGMENTS = 2;
export const MAX_NARRATION_BUFFER_SEGMENTS = 8;

/**
 * Keep more audio queued when measured inference time exceeds audio duration.
 * Invalid first-sample measurements use the small conservative default.
 */
export function getAdaptiveNarrationBufferSize(
  generationMs: number,
  audioDurationSeconds: number,
  playbackRate: number,
) {
  if (
    !Number.isFinite(generationMs) || generationMs <= 0 ||
    !Number.isFinite(audioDurationSeconds) || audioDurationSeconds <= 0 ||
    !Number.isFinite(playbackRate) || playbackRate <= 0
  ) return MIN_NARRATION_BUFFER_SEGMENTS;

  const generationToPlaybackRatio = generationMs / (audioDurationSeconds * 1000 * playbackRate);
  return Math.max(
    MIN_NARRATION_BUFFER_SEGMENTS,
    Math.min(MAX_NARRATION_BUFFER_SEGMENTS, Math.ceil(MIN_NARRATION_BUFFER_SEGMENTS * generationToPlaybackRatio)),
  );
}
