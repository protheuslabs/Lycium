import { reduceStationaryNoise } from "./audioNoiseReduction";
import { buildAudioWaveformEnvelope } from "./audioWaveform";
import { audioTimeUsFromFrames, audioClipDurationUs, type AudioAsset, type AudioClip, type AudioProject, type AudioTrack } from "./audioStudioModel";
import type { DecodedAudioSamples } from "./audioStudioRender";

export const AUDIO_STUDIO_IMPORT_LIMIT_BYTES = 128 * 1024 * 1024;
export const AUDIO_STUDIO_DECODED_LIMIT_BYTES = 512 * 1024 * 1024;

export type DecodedAudioAsset = {
  asset: AudioAsset;
  blob: Blob;
  buffer: AudioBuffer;
  samples: DecodedAudioSamples;
};

export type AudioMeterReading = { peak: number; clipped: boolean; left: number; right: number };

function newAudioContext(): AudioContext {
  const Context = globalThis.AudioContext;
  if (!Context) throw new Error("Audio playback is not available in this browser.");
  return new Context({ latencyHint: "playback" });
}

function copyAudioBuffer(buffer: AudioBuffer): DecodedAudioSamples {
  return { sampleRate: buffer.sampleRate, channels: Array.from({ length: buffer.numberOfChannels }, (_, channel) => buffer.getChannelData(channel)) };
}

export async function decodeAudioFile(file: File, id: string, audioContext?: AudioContext): Promise<DecodedAudioAsset> {
  if (!file.size) throw new Error("This audio file is empty.");
  if (file.size > AUDIO_STUDIO_IMPORT_LIMIT_BYTES) throw new Error("Audio files are limited to 128 MB per import. Trim or convert this file before importing.");
  const context = audioContext ?? newAudioContext();
  let buffer: AudioBuffer;
  try {
    buffer = await context.decodeAudioData(await file.arrayBuffer());
  } catch {
    throw new Error(`Your browser could not decode “${file.name}”. Try a WAV, MP3, OGG, M4A, AAC or WebM audio file supported by this browser.`);
  } finally {
    if (!audioContext) void context.close();
  }
  const decodedBytes = buffer.length * buffer.numberOfChannels * Float32Array.BYTES_PER_ELEMENT;
  if (decodedBytes > AUDIO_STUDIO_DECODED_LIMIT_BYTES) throw new Error("This file expands beyond the 512 MB decoded-audio workspace limit. Use a shorter or lower-channel-count source.");
  const samples = copyAudioBuffer(buffer);
  const envelope = buildAudioWaveformEnvelope(samples.channels, samples.sampleRate);
  const asset: AudioAsset = {
    id,
    fileName: file.name,
    mediaType: file.type || "application/octet-stream",
    byteLength: file.size,
    durationUs: audioTimeUsFromFrames(buffer.length, buffer.sampleRate),
    sampleRate: buffer.sampleRate,
    channelCount: buffer.numberOfChannels,
    waveform: envelope,
    importedAt: new Date().toISOString(),
  };
  return { asset, blob: file.slice(0, file.size, file.type), buffer, samples };
}

function effectNodes(context: AudioContext, track: AudioTrack, sampleRate: number): AudioNode[] {
  return track.effects.filter(effect => effect.enabled).flatMap(effect => {
    if (effect.kind === "gain") {
      const gain = context.createGain();
      gain.gain.value = effect.gain;
      return [gain];
    }
    if (effect.kind === "lowpass" || effect.kind === "highpass") {
      const filter = context.createBiquadFilter();
      filter.type = effect.kind;
      filter.frequency.value = Math.min(effect.frequencyHz, sampleRate * 0.49);
      return [filter];
    }
    return [];
  });
}

function effectNodesForClip(context: AudioContext, clip: AudioClip, sampleRate: number): AudioNode[] {
  return clip.effects.filter(effect => effect.enabled).flatMap(effect => {
    if (effect.kind === "gain") {
      const gain = context.createGain();
      gain.gain.value = effect.gain;
      return [gain];
    }
    if (effect.kind === "lowpass" || effect.kind === "highpass") {
      const filter = context.createBiquadFilter();
      filter.type = effect.kind;
      filter.frequency.value = Math.min(effect.frequencyHz, sampleRate * 0.49);
      return [filter];
    }
    return [];
  });
}

function connectChain(nodes: AudioNode[], destination: AudioNode): void {
  for (let index = 0; index < nodes.length - 1; index += 1) nodes[index]!.connect(nodes[index + 1]!);
  nodes.at(-1)?.connect(destination);
}

function waveformPeak(asset: AudioAsset): number {
  let peak = 0;
  for (const channel of asset.waveform.channels) for (let index = 0; index < channel.min.length; index += 1) {
    peak = Math.max(peak, Math.abs(channel.min[index] ?? 0), Math.abs(channel.max[index] ?? 0));
  }
  return peak;
}

/** Web Audio scheduler driven by AudioContext time; React is only a display/control surface. */
export class AudioStudioAudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private leftAnalyser: AnalyserNode | null = null;
  private rightAnalyser: AnalyserNode | null = null;
  private sources = new Set<AudioBufferSourceNode>();
  private decoded = new Map<string, DecodedAudioAsset>();
  private processedBuffer: { key: string; buffer: AudioBuffer } | null = null;
  private isRunning = false;
  private projectStartUs = 0;
  private contextStartSeconds = 0;
  private lastPositionUs = 0;
  private clipSince = 0;
  private onEnded: (() => void) | null = null;

  get audioContext(): AudioContext {
    if (!this.context || this.context.state === "closed") {
      this.context = newAudioContext();
      this.master = this.context.createGain();
      this.analyser = this.context.createAnalyser();
      this.analyser.fftSize = 1024;
      this.master.connect(this.analyser);
      this.analyser.connect(this.context.destination);
      const splitter = this.context.createChannelSplitter(2);
      this.leftAnalyser = this.context.createAnalyser();
      this.rightAnalyser = this.context.createAnalyser();
      this.leftAnalyser.fftSize = 1024;
      this.rightAnalyser.fftSize = 1024;
      this.master.connect(splitter);
      splitter.connect(this.leftAnalyser, 0);
      splitter.connect(this.rightAnalyser, 1);
    }
    return this.context;
  }

  async importFile(file: File, id: string): Promise<DecodedAudioAsset> {
    const decoded = await decodeAudioFile(file, id, this.audioContext);
    this.decoded.set(id, decoded);
    return decoded;
  }

  registerAsset(decoded: DecodedAudioAsset): void { this.decoded.set(decoded.asset.id, decoded); }
  getDecodedAssets(): ReadonlyMap<string, DecodedAudioSamples> { return new Map([...this.decoded].map(([id, value]) => [id, value.samples])); }
  getAssetBlobs(): ReadonlyMap<string, Blob> { return new Map([...this.decoded].map(([id, value]) => [id, value.blob])); }
  getDecodedMemoryBytes(): number { return [...this.decoded.values()].reduce((total, value) => total + value.buffer.length * value.buffer.numberOfChannels * 4, 0); }

  private sourceBuffer(assetId: string, strength: number | undefined, reverse: boolean): AudioBuffer | undefined {
    const asset = this.decoded.get(assetId);
    if (!asset || !this.context) return undefined;
    const key = JSON.stringify([assetId, strength ?? null, reverse]);
    if (this.processedBuffer?.key === key) return this.processedBuffer.buffer;
    if (strength === undefined && !reverse) return asset.buffer;
    const samples = strength === undefined ? asset.samples : reduceStationaryNoise(asset.samples, strength);
    const buffer = this.context.createBuffer(samples.channels.length, asset.buffer.length, asset.buffer.sampleRate);
    samples.channels.forEach((source, channel) => {
      const target = buffer.getChannelData(channel);
      if (reverse) for (let index = 0; index < source.length; index++) target[index] = source[source.length - index - 1] ?? 0;
      else target.set(source);
    });
    this.processedBuffer = { key, buffer };
    return buffer;
  }

  private stopSources(): void {
    for (const source of this.sources) {
      source.onended = null;
      try { source.stop(); } catch { /* already ended */ }
      source.disconnect();
    }
    this.sources.clear();
  }

  private projectClockUs(): number {
    if (!this.isRunning || !this.context) return this.lastPositionUs;
    const elapsed = Math.max(0, this.context.currentTime - this.contextStartSeconds);
    return Math.min(this.clipSince, this.projectStartUs + Math.round(elapsed * 1_000_000));
  }

  currentTimeUs(): number { return this.projectClockUs(); }
  playing(): boolean { return this.isRunning; }

  async play(project: AudioProject, positionUs = this.lastPositionUs, onEnded?: () => void): Promise<void> {
    const context = this.audioContext;
    await context.resume();
    this.stopSources();
    this.isRunning = false;
    const projectDuration = project.clips.reduce((max, clip) => Math.max(max, clip.positionUs + audioClipDurationUs(clip)), 0);
    const startUs = Math.max(0, Math.min(projectDuration, positionUs));
    if (startUs >= projectDuration) { this.lastPositionUs = 0; return; }
    this.projectStartUs = startUs;
    this.lastPositionUs = startUs;
    this.contextStartSeconds = context.currentTime + 0.035;
    this.clipSince = projectDuration;
    this.onEnded = onEnded ?? null;
    const anySolo = project.tracks.some(track => track.solo && !track.muted);
    const trackMap = new Map(project.tracks.filter(track => !track.muted && (!anySolo || track.solo)).map(track => [track.id, track]));
    this.master!.gain.setValueAtTime(project.masterVolume, this.contextStartSeconds);
    const trackRoutes = new Map<string, GainNode>();
    for (const track of trackMap.values()) {
      const gain = context.createGain();
      gain.gain.value = track.volume;
      const pan = context.createStereoPanner();
      pan.pan.value = track.pan;
      connectChain([gain, pan], this.master!);
      trackRoutes.set(track.id, gain);
    }
    let scheduledCount = 0;
    for (const clip of project.clips) {
      const track = trackMap.get(clip.trackId);
      const decoded = this.decoded.get(clip.assetId);
      if (!track || !decoded) continue;
      const clipDurationUs = audioClipDurationUs(clip);
      const clipEndUs = clip.positionUs + clipDurationUs;
      if (clipEndUs <= startUs) continue;
      const timelineStartUs = Math.max(clip.positionUs, startUs);
      const elapsedTimelineUs = timelineStartUs - clip.positionUs;
      const sourceStartSec = clip.sourceStartUs / 1_000_000;
      const sourceEndSec = clip.sourceEndUs / 1_000_000;
      const sourceElapsedSec = elapsedTimelineUs * clip.playbackRate / 1_000_000;
      const reverse = clip.effects.some(effect => effect.kind === "reverse" && effect.enabled);
      const denoise = clip.effects.find(effect => effect.enabled && effect.kind === "noise-reduction");
      const sourceBuffer = this.sourceBuffer(clip.assetId, denoise?.kind === "noise-reduction" ? denoise.strength : undefined, reverse);
      if (!sourceBuffer) continue;
      const bufferSource = context.createBufferSource();
      bufferSource.buffer = sourceBuffer;
      bufferSource.playbackRate.value = clip.playbackRate;
      let offsetSec = sourceStartSec + sourceElapsedSec;
      let durationSec = Math.max(0.001, sourceEndSec - offsetSec);
      if (reverse) {
        offsetSec = decoded.buffer.duration - sourceEndSec + sourceElapsedSec;
        durationSec = Math.max(0.001, sourceEndSec - sourceStartSec - sourceElapsedSec);
      }
      const scheduledAt = this.contextStartSeconds + Math.max(0, clip.positionUs - startUs) / 1_000_000;
      const clipGain = context.createGain();
      const initialElapsed = Math.max(0, elapsedTimelineUs);
      const initialFadeIn = clip.fadeInUs ? Math.min(1, initialElapsed / clip.fadeInUs) : 1;
      const initialRemaining = Math.max(0, clipDurationUs - initialElapsed);
      const initialFadeOut = clip.fadeOutUs ? Math.min(1, initialRemaining / clip.fadeOutUs) : 1;
      const normalizer = clip.effects.find(effect => effect.enabled && effect.kind === "normalize");
      const sourcePeak = denoise ? Array.from({ length: sourceBuffer.numberOfChannels }, (_, channel) => sourceBuffer.getChannelData(channel).reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0)).reduce((a, b) => Math.max(a, b), 0) : waveformPeak(decoded.asset);
      const normalizationGain = normalizer?.kind === "normalize" && sourcePeak > 0 ? normalizer.targetPeak / sourcePeak : 1;
      const baseGain = clip.gain * initialFadeIn * initialFadeOut * normalizationGain;
      clipGain.gain.setValueAtTime(baseGain, scheduledAt);
      if (clip.fadeInUs > initialElapsed) {
        clipGain.gain.setValueAtTime(baseGain, scheduledAt);
        clipGain.gain.linearRampToValueAtTime(clip.gain * normalizationGain, scheduledAt + (clip.fadeInUs - initialElapsed) / 1_000_000);
      }
      if (clip.fadeOutUs > 0 && initialRemaining <= clip.fadeOutUs) {
        clipGain.gain.setValueAtTime(baseGain, scheduledAt);
        clipGain.gain.linearRampToValueAtTime(0, scheduledAt + initialRemaining / 1_000_000);
      } else if (clip.fadeOutUs > 0) {
        clipGain.gain.setValueAtTime(clip.gain * normalizationGain, scheduledAt + (initialRemaining - clip.fadeOutUs) / 1_000_000);
        clipGain.gain.linearRampToValueAtTime(0, scheduledAt + initialRemaining / 1_000_000);
      }
      const clipEffects = effectNodesForClip(context, clip, decoded.buffer.sampleRate);
      const trackEffects = effectNodes(context, track, decoded.buffer.sampleRate);
      const signalChain = [...clipEffects, ...trackEffects, clipGain];
      bufferSource.connect(signalChain[0]!);
      connectChain(signalChain, trackRoutes.get(track.id)!);
      const untilEndUs = clipEndUs - timelineStartUs;
      this.clipSince = Math.max(this.clipSince, startUs + untilEndUs);
      scheduledCount += 1;
      this.sources.add(bufferSource);
      bufferSource.onended = () => {
        this.sources.delete(bufferSource);
        bufferSource.disconnect();
        if (this.isRunning && this.sources.size === 0) {
          this.isRunning = false;
          this.lastPositionUs = projectDuration;
          this.onEnded?.();
        }
      };
      bufferSource.start(scheduledAt, Math.max(0, offsetSec), durationSec);
    }
    this.clipSince = projectDuration;
    if (scheduledCount === 0) { this.lastPositionUs = projectDuration; return; }
    this.isRunning = true;
  }

  pause(): number {
    const position = this.projectClockUs();
    this.lastPositionUs = position;
    this.isRunning = false;
    this.stopSources();
    return position;
  }

  stop(): void { this.isRunning = false; this.lastPositionUs = 0; this.stopSources(); }

  seek(positionUs: number): number {
    const bounded = Math.max(0, Number.isFinite(positionUs) ? Math.round(positionUs) : 0);
    const wasPlaying = this.isRunning;
    this.pause();
    this.lastPositionUs = bounded;
    return wasPlaying ? bounded : this.lastPositionUs;
  }

  setMasterVolume(value: number): void { if (this.master) this.master.gain.setTargetAtTime(Math.max(0, Math.min(4, value)), this.audioContext.currentTime, 0.015); }

  meter(): AudioMeterReading {
    if (!this.analyser || !this.leftAnalyser || !this.rightAnalyser) return { peak: 0, clipped: false, left: 0, right: 0 };
    const measure = (analyser: AnalyserNode) => {
      const samples = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(samples);
      let peak = 0;
      let squareSum = 0;
      for (const sample of samples) { peak = Math.max(peak, Math.abs(sample)); squareSum += sample * sample; }
      return Math.max(peak, Math.sqrt(squareSum / Math.max(1, samples.length)));
    };
    const left = measure(this.leftAnalyser);
    const right = measure(this.rightAnalyser);
    const peak = Math.max(left, right);
    return { peak, clipped: peak >= 0.999, left, right };
  }

  releaseUnusedAssets(assetIds: ReadonlySet<string>): void {
    for (const id of this.decoded.keys()) if (!assetIds.has(id)) { this.decoded.delete(id); this.processedBuffer = null; }
  }

  async dispose(): Promise<void> {
    this.stop();
    this.decoded.clear();
    this.processedBuffer = null;
    const context = this.context;
    this.context = null; this.master = null; this.analyser = null; this.leftAnalyser = null; this.rightAnalyser = null;
    if (context && context.state !== "closed") await context.close();
  }
}
