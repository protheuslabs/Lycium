import {
  SPEECH_MODELS,
  checkSpeechCompatibility,
  listSpeechVoices,
  type SpeechBackend,
  type SpeechPrecision,
} from "../../runtime/speechService";
import { DEFAULT_TEXT_READER_SETTINGS, normalizeTextReaderSettings, type TextReaderSettings } from "./textToSpeechReaderModel";
import type { Mp3QualityKbps } from "./textToSpeechAudio";

export const STORAGE_KEY = "lycium-tts-settings-v2";
const LEGACY_STORAGE_KEY = "lycium-text-reader-v1";
const DEFAULT_VOICE = "af_bella";
const BACKENDS: SpeechBackend[] = ["auto", "webgpu", "wasm"];
const PRECISIONS: SpeechPrecision[] = ["fp32", "fp16", "q8", "q4", "q4f16"];
const MP3_BITRATES: Mp3QualityKbps[] = [96, 128, 192, 256];

export type SpeechExportFormat = "wav" | "mp3";

export type SpeechStudioSettings = TextReaderSettings & {
  modelId: string;
  voiceId: string;
  backend: SpeechBackend;
  precision: SpeechPrecision;
  synthesisSpeed: number;
  playbackSpeed: number;
  saveDraft: boolean;
  filename: string;
  exportFormat: SpeechExportFormat;
  mp3Bitrate: Mp3QualityKbps;
  sidebarOpen: boolean;
};
export type ReadingPlayback = "idle" | "speaking" | "paused" | "speed-reading" | "speed-paused";

export const DEFAULT_SETTINGS: SpeechStudioSettings = {
  ...DEFAULT_TEXT_READER_SETTINGS,
  text: "",
  modelId: SPEECH_MODELS[0].id,
  voiceId: DEFAULT_VOICE,
  backend: "auto",
  precision: "fp32",
  synthesisSpeed: 1,
  playbackSpeed: 1,
  saveDraft: false,
  filename: "lycium-speech",
  exportFormat: "wav",
  mp3Bitrate: 192,
  sidebarOpen: true,
};

export function readSpeechStudioSettings(): SpeechStudioSettings {
  try {
    const current = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as Partial<SpeechStudioSettings> | null;
    const legacy = current ? null : JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY) || "null") as Partial<TextReaderSettings> | null;
    const raw = (current ?? legacy ?? {}) as Partial<SpeechStudioSettings>;
    const reading = normalizeTextReaderSettings(raw);
    const backend = BACKENDS.includes(raw.backend as SpeechBackend) ? raw.backend as SpeechBackend : "auto";
    const storedPrecision = PRECISIONS.includes(raw.precision as SpeechPrecision) ? raw.precision as SpeechPrecision : backend === "wasm" ? "q8" : "fp32";
    const precision = checkSpeechCompatibility(SPEECH_MODELS[0].id, backend, storedPrecision).compatible ? storedPrecision : backend === "wasm" ? "q8" : "fp32";
    const savedDraft = raw.saveDraft === true;
    const modelId = SPEECH_MODELS.some(m => m.id === raw.modelId) ? String(raw.modelId) : SPEECH_MODELS[0].id;
    const modelVoices = listSpeechVoices(modelId);
    const voiceId = modelVoices.some(voice => voice.id === raw.voiceId) ? String(raw.voiceId) : modelVoices[0]!.id;
    return {
      ...reading,
      text: savedDraft && typeof raw.text === "string" ? raw.text : "",
      modelId,
      voiceId,
      backend,
      precision,
      synthesisSpeed: typeof raw.synthesisSpeed === "number" && Number.isFinite(raw.synthesisSpeed) ? Math.min(2, Math.max(.5, raw.synthesisSpeed)) : 1,
      playbackSpeed: typeof raw.playbackSpeed === "number" && Number.isFinite(raw.playbackSpeed) ? Math.min(2, Math.max(.5, raw.playbackSpeed)) : 1,
      saveDraft: savedDraft,
      filename: typeof raw.filename === "string" && raw.filename.trim() ? raw.filename : "lycium-speech",
      exportFormat: raw.exportFormat === "mp3" ? "mp3" : "wav",
      mp3Bitrate: MP3_BITRATES.includes(raw.mp3Bitrate as Mp3QualityKbps) ? raw.mp3Bitrate as Mp3QualityKbps : 192,
      sidebarOpen: raw.sidebarOpen !== false,
    };
  } catch { return DEFAULT_SETTINGS; }
}

export function formatSpeechTime(seconds: number) {
  const value = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}

export function extensionlessSpeechFilename(value: string) {
  return value.trim().replace(/\.(wav|mp3)$/i, "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").replace(/\s+/g, "-").slice(0, 100) || "lycium-speech";
}

export function estimateGeneratedAudioSeconds(text: string, rate: number) {
  const wordCount = text.trim() ? text.trim().split(/\s+/u).length : 0;
  return wordCount ? (wordCount / (175 * rate)) * 60 : 0;
}
