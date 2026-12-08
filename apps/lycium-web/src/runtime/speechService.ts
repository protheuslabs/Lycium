import {
  getBrowserKokoroNarration,
  loadBrowserKokoroModel,
  unloadBrowserKokoroModel,
  KOKORO_LECTURE_DEFAULT_VOICE,
  KOKORO_VOICE_IDS,
  narrationModelInfo,
  getNarrationDiagnostics,
  subscribeNarrationDiagnostics,
  recordNarrationBoundaryWait,
  recordNarrationPrefetchUsed,
  recordNarrationSeekAborts,
  updateNarrationBufferDiagnostics,
  type KokoroGenerationOptions,
  type NarratedSegment,
  type NarrationDiagnostics,
  type KokoroProgress,
} from "./browserKokoroNarration";

export type SpeechBackend = "auto" | "webgpu" | "wasm";
export type SpeechPrecision = "fp32" | "fp16" | "q8" | "q4" | "q4f16";
export type SpeechConfiguration = { backend: SpeechBackend; precisions: readonly SpeechPrecision[] };
export type { NarratedSegment };
export type SpeechVoice = { id: string; name: string; language: string; accent: string; gender: "female" | "male" };
export type GeneratedSpeech = NarratedSegment & { modelId: string; voiceId: string; timing: null };
export type SpeechGenerateOptions = Omit<KokoroGenerationOptions, "voice"> & { modelId?: string; voiceId?: string };
export type SpeechModel = {
  id: string;
  revision: string;
  name: string;
  provider: "kokoro-js";
  runtime: "browser-local";
  languages: readonly string[];
  voices: readonly SpeechVoice[];
  backends: readonly SpeechBackend[];
  precisions: readonly SpeechPrecision[];
  configurations: readonly SpeechConfiguration[];
  estimatedDownloadBytes: number;
  license: "Apache-2.0";
  voiceLicense: "Apache-2.0";
  capabilities: { generatedAudio: true; progressiveAudio: false; streaming: false; measuredDuration: true; wordTimings: false; sentenceTimings: false };
  measurements: { status: "measured" | "not-measured"; hardware?: string; backend?: string; precision?: string; realTimeFactor?: number; notes?: string };
};

const kokoroInfo = narrationModelInfo();
const kokoroVoices: readonly SpeechVoice[] = KOKORO_VOICE_IDS.map(id => ({
  id,
  name: id.slice(3, 4).toUpperCase() + id.slice(4),
  language: id.startsWith("bf_") || id.startsWith("bm_") ? "en-GB" : "en-US",
  accent: id.startsWith("bf_") || id.startsWith("bm_") ? "British English" : "American English",
  gender: id.startsWith("af_") || id.startsWith("bf_") ? "female" : "male",
}));

export const SPEECH_MODELS: readonly SpeechModel[] = [{
  id: kokoroInfo.id,
  revision: kokoroInfo.revision,
  name: "Kokoro 82M",
  provider: "kokoro-js",
  runtime: "browser-local",
  languages: ["en-US", "en-GB"],
  voices: kokoroVoices,
  backends: ["auto", "webgpu", "wasm"],
  precisions: ["fp32", "fp16", "q8", "q4", "q4f16"],
  configurations: [
    { backend: "auto", precisions: ["fp32"] },
    { backend: "webgpu", precisions: ["fp32", "fp16"] },
    { backend: "wasm", precisions: ["q8", "q4", "q4f16"] },
  ],
  estimatedDownloadBytes: kokoroInfo.estimatedModelBytes,
  license: "Apache-2.0",
  voiceLicense: "Apache-2.0",
  capabilities: { generatedAudio: true, progressiveAudio: false, streaming: false, measuredDuration: true, wordTimings: false, sentenceTimings: false },
  measurements: { status: "measured", hardware: "Apple Silicon Mac with Chrome", backend: "WebGPU", precision: "fp32", realTimeFactor: 0.149, notes: "One warm isolated sample; not a sustained lecture result. See the lecture narration checklist for context and WASM comparisons." },
}];

export type SpeechPlaybackOnlyProvider = {
  id: "device-speech-synthesis";
  kind: "playback-only";
  providesAudioBlob: false;
  providesMeasuredDuration: false;
  providesWordTimings: false;
};
export const DEVICE_SPEECH_SYNTHESIS: SpeechPlaybackOnlyProvider = {
  id: "device-speech-synthesis",
  kind: "playback-only",
  providesAudioBlob: false,
  providesMeasuredDuration: false,
  providesWordTimings: false,
};

export function listSpeechModels() { return SPEECH_MODELS; }
export function listSpeechVoices(modelId: string): readonly SpeechVoice[] {
  const model = SPEECH_MODELS.find(item => item.id === modelId);
  if (!model) throw new Error(`Unknown speech model: ${modelId}`);
  return model.voices;
}
export function checkSpeechCompatibility(modelId: string, backend: SpeechBackend, precision: SpeechPrecision) {
  const model = SPEECH_MODELS.find(item => item.id === modelId);
  if (!model) return { compatible: false, reason: `Unknown speech model: ${modelId}` };
  if (!model.backends.includes(backend)) return { compatible: false, reason: `${backend} is not supported by ${model.name}.` };
  if (!model.configurations.some(configuration => configuration.backend === backend && configuration.precisions.includes(precision))) return { compatible: false, reason: `${backend} with ${precision} precision has not been verified for ${model.name}.` };
  return { compatible: true as const, reason: null };
}

export async function generateSpeech(text: string, options: SpeechGenerateOptions = {}): Promise<GeneratedSpeech> {
  const modelId = options.modelId ?? kokoroInfo.id;
  const voiceId = options.voiceId ?? KOKORO_LECTURE_DEFAULT_VOICE;
  const model = SPEECH_MODELS.find(item => item.id === modelId);
  if (!model) throw new Error(`Unknown speech model: ${modelId}`);
  const voice = model.voices.find(item => item.id === voiceId);
  if (!voice) throw new Error(`Voice ${voiceId} is not available for ${model.name}.`);
  const backend = options.backend ?? "auto";
  const precision = options.precision ?? "fp32";
  const compatibility = checkSpeechCompatibility(modelId, backend, precision);
  if (!compatibility.compatible) throw new Error(compatibility.reason);
  const segment = await getBrowserKokoroNarration(text, { ...options, voice: voice.id });
  return { ...segment, modelId, voiceId, timing: null };
}

export async function loadSpeechModel(modelId = kokoroInfo.id, options: { backend?: SpeechBackend; precision?: SpeechPrecision; signal?: AbortSignal; onProgress?: (progress: SpeechProgress) => void } = {}) {
  const compatibility = checkSpeechCompatibility(modelId, options.backend ?? "auto", options.precision ?? "fp32");
  if (!compatibility.compatible) throw new Error(compatibility.reason);
  return loadBrowserKokoroModel(options);
}

export function unloadSpeechModel(modelId = kokoroInfo.id) {
  if (!SPEECH_MODELS.some(model => model.id === modelId)) throw new Error(`Unknown speech model: ${modelId}`);
  unloadBrowserKokoroModel();
}

export type SpeechProgress = KokoroProgress;
export type SpeechDiagnostics = NarrationDiagnostics;
export function getSpeechDiagnostics() { return getNarrationDiagnostics(); }
export function subscribeSpeechDiagnostics(listener: (value: SpeechDiagnostics) => void) { return subscribeNarrationDiagnostics(listener); }
export { recordNarrationBoundaryWait, recordNarrationPrefetchUsed, recordNarrationSeekAborts, updateNarrationBufferDiagnostics };
