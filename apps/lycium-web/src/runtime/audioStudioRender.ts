import { reduceStationaryNoise } from "./audioNoiseReduction";
import { audioFramesAtTimeUs, audioTimeUsFromFrames, audioClipDurationUs, getAudioProjectDurationUs, type AudioClip, type AudioEffect, type AudioProject, type AudioTrack } from "./audioStudioModel";

export type DecodedAudioSamples = { sampleRate: number; channels: readonly Float32Array[] };
export type AudioRenderOptions = {
  sampleRate?: number;
  channels?: 1 | 2;
  startUs?: number;
  endUs?: number;
  onProgress?: (progress: number) => void;
  shouldCancel?: () => boolean;
};
export type AudioRenderReport = { durationUs: number; sampleRate: number; channels: 1 | 2; frameCount: number; peak: number; clippedFrames: number };

const MICROSECONDS = 1_000_000;
const RENDER_BLOCK_FRAMES = 24_000;

type FilterMemory = { previousInput: number; previousOutput: number };

function enabledEffects(effects: readonly AudioEffect[], kind: AudioEffect["kind"]): AudioEffect[] {
  return effects.filter(effect => effect.enabled && effect.kind === kind);
}

function sampleAt(samples: Float32Array, sourceFrame: number): number {
  if (!samples.length) return 0;
  const clamped = Math.max(0, Math.min(samples.length - 1, sourceFrame));
  const left = Math.floor(clamped);
  const right = Math.min(samples.length - 1, left + 1);
  const fraction = clamped - left;
  return (samples[left] ?? 0) * (1 - fraction) + (samples[right] ?? 0) * fraction;
}

function normalizerGain(clip: AudioClip, effects: readonly AudioEffect[], source: DecodedAudioSamples): number {
  const normalizer = enabledEffects(effects, "normalize").at(-1);
  if (!normalizer || normalizer.kind !== "normalize") return 1;
  const start = Math.max(0, audioFramesAtTimeUs(clip.sourceStartUs, source.sampleRate));
  const end = Math.min(source.channels[0]?.length ?? 0, audioFramesAtTimeUs(clip.sourceEndUs, source.sampleRate));
  let peak = 0;
  for (const channel of source.channels) for (let frame = start; frame < end; frame += 1) peak = Math.max(peak, Math.abs(channel[frame] ?? 0));
  return peak > 0 ? normalizer.targetPeak / peak : 1;
}

function processSample(input: number, effects: readonly AudioEffect[], state: FilterMemory[], sampleRate: number, normalization: number): number {
  let value = input;
  let memoryIndex = 0;
  for (const effect of effects) {
    if (!effect.enabled) continue;
    if (effect.kind === "gain") value *= effect.gain;
    else if (effect.kind === "normalize") value *= normalization;
    else if (effect.kind === "lowpass" || effect.kind === "highpass") {
      const memory = state[memoryIndex] ?? { previousInput: 0, previousOutput: 0 };
      state[memoryIndex] = memory;
      const cutoff = Math.min(effect.frequencyHz, sampleRate * 0.49);
      const alpha = Math.exp(-2 * Math.PI * cutoff / sampleRate);
      if (effect.kind === "lowpass") {
        memory.previousOutput += (1 - alpha) * (value - memory.previousOutput);
        value = memory.previousOutput;
      } else {
        const output = alpha * (memory.previousOutput + value - memory.previousInput);
        memory.previousInput = value;
        memory.previousOutput = output;
        value = output;
      }
      memoryIndex += 1;
    }
  }
  return value;
}

function readClipChannel(clip: AudioClip, source: DecodedAudioSamples, outputFrameTimeUs: number, channelIndex: number, reverse: boolean): number {
  const elapsedUs = Math.max(0, outputFrameTimeUs - clip.positionUs);
  const channel = source.channels[Math.min(channelIndex, source.channels.length - 1)] ?? source.channels[0];
  if (!channel) return 0;
  const sourceStartFrame = audioFramesAtTimeUs(clip.sourceStartUs, source.sampleRate);
  const sourceEndFrame = Math.min(channel.length, audioFramesAtTimeUs(clip.sourceEndUs, source.sampleRate));
  const elapsedFrames = elapsedUs * clip.playbackRate * source.sampleRate / MICROSECONDS;
  const frame = reverse ? Math.max(sourceStartFrame, sourceEndFrame - 1 - elapsedFrames) : sourceStartFrame + elapsedFrames;
  return sampleAt(channel, frame);
}

function addClipToBlock(
  left: Float32Array,
  right: Float32Array | undefined,
  blockStartFrame: number,
  outputRate: number,
  regionStartFrame: number,
  clip: AudioClip,
  track: AudioTrack,
  source: DecodedAudioSamples,
  masterVolume: number,
  memories: FilterMemory[][],
  normalization: number,
): void {
  if (source.channels.length === 0 || source.channels.length > 2) throw new Error(`“${clip.name}” has ${source.channels.length} channels; export currently supports mono and stereo source audio.`);
  const durationUs = audioClipDurationUs(clip);
  const clipStartFrame = audioFramesAtTimeUs(clip.positionUs, outputRate);
  const clipEndFrame = clipStartFrame + audioFramesAtTimeUs(durationUs, outputRate);
  const from = Math.max(blockStartFrame, clipStartFrame, regionStartFrame);
  const to = Math.min(blockStartFrame + left.length, clipEndFrame);
  if (to <= from) return;
  const reverse = enabledEffects(clip.effects, "reverse").length > 0;
  const filters = [...clip.effects, ...track.effects];
  const useEqualPower = source.channels.length === 1 && right;
  const pan = track.pan;
  const monoLeftPan = useEqualPower ? Math.cos((pan + 1) * Math.PI / 4) : 1;
  const monoRightPan = useEqualPower ? Math.sin((pan + 1) * Math.PI / 4) : 1;
  const stereoLeftPan = pan > 0 ? Math.cos(pan * Math.PI / 2) : 1;
  const stereoRightPan = pan < 0 ? Math.cos(-pan * Math.PI / 2) : 1;
  for (let frame = from; frame < to; frame += 1) {
    const relativeFrame = frame - clipStartFrame;
    const elapsedUs = audioTimeUsFromFrames(relativeFrame, outputRate);
    if (elapsedUs >= durationUs) continue;
    const absoluteFrame = frame - blockStartFrame;
    const timelineUs = clip.positionUs + elapsedUs;
    const fadeIn = clip.fadeInUs > 0 ? Math.min(1, elapsedUs / clip.fadeInUs) : 1;
    const remainingUs = durationUs - elapsedUs;
    const fadeOut = clip.fadeOutUs > 0 ? Math.min(1, remainingUs / clip.fadeOutUs) : 1;
    const gain = clip.gain * track.volume * masterVolume * fadeIn * fadeOut;
    const sourceLeft = readClipChannel(clip, source, timelineUs, 0, reverse);
    const trackLeft = processSample(sourceLeft, filters, memories[0]!, source.sampleRate, normalization);
    const sourceRight = source.channels.length > 1 ? readClipChannel(clip, source, timelineUs, 1, reverse) : sourceLeft;
    const trackRight = source.channels.length > 1 ? processSample(sourceRight, filters, memories[1]!, source.sampleRate, normalization) : trackLeft;
    if (right) {
      left[absoluteFrame]! += trackLeft * gain * (source.channels.length === 1 ? monoLeftPan : stereoLeftPan);
      right[absoluteFrame]! += trackRight * gain * (source.channels.length === 1 ? monoRightPan : stereoRightPan);
    } else {
      left[absoluteFrame]! += (trackLeft + trackRight) * 0.5 * gain;
    }
  }
}

function isAudibleTrack(track: AudioTrack, anySolo: boolean): boolean {
  return !track.muted && (!anySolo || track.solo);
}

function yieldToBrowser(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, 0));
}

function writeWavHeader(sampleRate: number, channels: 1 | 2, frameCount: number): Uint8Array {
  const dataBytes = frameCount * channels * 2;
  if (!Number.isSafeInteger(dataBytes) || dataBytes > 0xffff_ffff - 36) throw new Error("This project exceeds the 4 GiB PCM WAV limit. Export a shorter selection.");
  const bytes = new Uint8Array(44);
  const view = new DataView(bytes.buffer);
  const tag = (offset: number, value: string) => { for (let index = 0; index < value.length; index += 1) view.setUint8(offset + index, value.charCodeAt(index)); };
  tag(0, "RIFF"); view.setUint32(4, dataBytes + 36, true); tag(8, "WAVE"); tag(12, "fmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true); view.setUint16(34, 16, true); tag(36, "data"); view.setUint32(40, dataBytes, true);
  return bytes;
}

function encodePcm16(left: Float32Array, right: Float32Array | undefined): { bytes: Uint8Array; peak: number; clippedFrames: number } {
  const channels = right ? 2 : 1;
  const bytes = new Uint8Array(left.length * channels * 2);
  const view = new DataView(bytes.buffer);
  let peak = 0;
  let clippedFrames = 0;
  for (let frame = 0; frame < left.length; frame += 1) {
    const leftSample = left[frame] ?? 0;
    const rightSample = right?.[frame] ?? 0;
    peak = Math.max(peak, Math.abs(leftSample), right ? Math.abs(rightSample) : 0);
    if (Math.abs(leftSample) > 1 || (right && Math.abs(rightSample) > 1)) clippedFrames += 1;
    const offset = frame * channels * 2;
    view.setInt16(offset, Math.round(Math.max(-1, Math.min(1, leftSample)) * (leftSample < 0 ? 32768 : 32767)), true);
    if (right) view.setInt16(offset + 2, Math.round(Math.max(-1, Math.min(1, rightSample)) * (rightSample < 0 ? 32768 : 32767)), true);
  }
  return { bytes, peak, clippedFrames };
}

/** Renders actual clip sample data in bounded blocks and returns a PCM16 WAV Blob. */
export async function renderAudioProjectWav(
  project: AudioProject,
  assets: ReadonlyMap<string, DecodedAudioSamples>,
  options: AudioRenderOptions = {},
): Promise<{ blob: Blob; report: AudioRenderReport }> {
  const sampleRate = options.sampleRate ?? 48_000;
  const channels = options.channels ?? 2;
  if (![22_050, 44_100, 48_000, 96_000].includes(sampleRate)) throw new Error("Choose a supported WAV sample rate: 22.05, 44.1, 48, or 96 kHz.");
  const startUs = options.startUs ?? 0;
  const endUs = options.endUs ?? getAudioProjectDurationUs(project);
  if (!Number.isSafeInteger(startUs) || !Number.isSafeInteger(endUs) || startUs < 0 || endUs <= startUs) throw new Error("Choose a non-empty range inside the audio project.");
  const startFrame = audioFramesAtTimeUs(startUs, sampleRate);
  const frameCount = audioFramesAtTimeUs(endUs - startUs, sampleRate);
  if (frameCount < 1) throw new Error("Selected range is shorter than one output sample.");
  const endFrame = startFrame + frameCount;
  const wavHeader = writeWavHeader(sampleRate, channels, frameCount);
  const anySolo = project.tracks.some(track => track.solo && !track.muted);
  const activeTracks = new Map(project.tracks.filter(track => isAudibleTrack(track, anySolo)).map(track => [track.id, track]));
  const activeClips = project.clips.filter(clip => activeTracks.has(clip.trackId) && clip.positionUs + audioClipDurationUs(clip) > startUs && clip.positionUs < endUs);
  const effectMemory = new Map<string, FilterMemory[][]>();
  const normalizations = new Map<string, number>();
  const clipSources = new Map<string, DecodedAudioSamples>();
  for (const clip of activeClips) {
    const source = assets.get(clip.assetId);
    if (!source) throw new Error(`Original audio for “${clip.name}” is unavailable. Restore the project archive or reimport the source.`);
    if (source.channels.length < 1 || source.channels.length > 2) throw new Error(`“${clip.name}” has ${source.channels.length} channels; WAV export currently supports mono and stereo source audio.`);
    const denoise = clip.effects.find(effect => effect.enabled && effect.kind === "noise-reduction");
    const processed = denoise?.kind === "noise-reduction" ? reduceStationaryNoise(source, denoise.strength) : source;
    clipSources.set(clip.id, processed);
    if (enabledEffects(clip.effects, "normalize").length) normalizations.set(clip.id, normalizerGain(clip, clip.effects, processed));
  }
  const parts: BlobPart[] = [wavHeader.buffer as ArrayBuffer];
  let peak = 0;
  let clippedFrames = 0;
  const blockFrames = Math.min(RENDER_BLOCK_FRAMES, frameCount);
  try {
    for (let blockStart = startFrame; blockStart < endFrame; blockStart += blockFrames) {
      if (options.shouldCancel?.()) throw new DOMException("Audio export was cancelled.", "AbortError");
      const length = Math.min(blockFrames, endFrame - blockStart);
      const left = new Float32Array(length);
      const right = channels === 2 ? new Float32Array(length) : undefined;
      const blockRegionStart = startFrame;
      for (const clip of activeClips) {
        const track = activeTracks.get(clip.trackId)!;
        const state = effectMemory.get(clip.id) ?? [...Array(2)].map(() => [] as FilterMemory[]);
        effectMemory.set(clip.id, state);
        addClipToBlock(left, right, blockStart, sampleRate, blockRegionStart, clip, track, clipSources.get(clip.id)!, project.masterVolume, state, normalizations.get(clip.id) ?? 1);
      }
      const encoded = encodePcm16(left, right);
      parts.push(encoded.bytes.buffer.slice(encoded.bytes.byteOffset, encoded.bytes.byteOffset + encoded.bytes.byteLength) as ArrayBuffer);
      peak = Math.max(peak, encoded.peak);
      clippedFrames += encoded.clippedFrames;
      options.onProgress?.(Math.min(1, (blockStart + length - startFrame) / frameCount));
      if (blockStart + length < endFrame) await yieldToBrowser();
    }
  } catch (error) {
    // Do not retain partially rendered output after cancellation or a processing failure.
    parts.length = 0;
    throw error;
  }
  options.onProgress?.(1);
  const durationUs = audioTimeUsFromFrames(frameCount, sampleRate);
  return { blob: new Blob(parts, { type: "audio/wav" }), report: { durationUs, sampleRate, channels, frameCount, peak, clippedFrames } };
}

export function inspectPcm16Wav(blob: Blob): Promise<{ durationSeconds: number; sampleRate: number; channels: number; dataBytes: number }> {
  return blob.slice(0, 44).arrayBuffer().then(buffer => {
    if (buffer.byteLength !== 44) throw new Error("WAV header is incomplete.");
    const view = new DataView(buffer);
    const tag = (offset: number) => String.fromCharCode(view.getUint8(offset), view.getUint8(offset + 1), view.getUint8(offset + 2), view.getUint8(offset + 3));
    if (tag(0) !== "RIFF" || tag(8) !== "WAVE" || tag(12) !== "fmt " || tag(36) !== "data" || view.getUint16(20, true) !== 1 || view.getUint16(34, true) !== 16) throw new Error("File is not a supported PCM16 WAV export.");
    const channels = view.getUint16(22, true), sampleRate = view.getUint32(24, true), dataBytes = view.getUint32(40, true);
    if (channels < 1 || channels > 2 || !sampleRate || dataBytes + 44 > blob.size || dataBytes % (channels * 2) !== 0) throw new Error("WAV format metadata is inconsistent.");
    return { durationSeconds: dataBytes / (channels * 2 * sampleRate), sampleRate, channels, dataBytes };
  });
}
