"use client";

import type { RefObject } from "react";
import { Check, CircleAlert, LoaderCircle, PanelRightClose, Play, RotateCcw, Sparkles, Square } from "lucide-react";
import {
  SPEECH_MODELS,
  checkSpeechCompatibility,
  unloadSpeechModel,
  type SpeechBackend,
  type SpeechModel,
  type SpeechPrecision,
  type SpeechProgress,
  type SpeechVoice,
} from "../../runtime/speechService";
import { formatSpeechTime, type SpeechStudioSettings } from "./textToSpeechReaderSettings";
import { isVerifiedStudioSpeechModel, speechModelReadinessMessage } from "../../runtime/speechModelReadiness";

const BACKENDS: SpeechBackend[] = ["auto", "webgpu", "wasm"];
const PRECISIONS: SpeechPrecision[] = ["fp32", "fp16", "q8", "q4", "q4f16"];

type Props = {
  model: SpeechModel;
  voices: readonly SpeechVoice[];
  selectedVoice?: SpeechVoice;
  settings: SpeechStudioSettings;
  isGenerating: boolean;
  previewBusy: boolean;
  previewUrl: string;
  previewAudioRef: RefObject<HTMLAudioElement | null>;
  progress: SpeechProgress | null;
  readyCount: number;
  segmentCount: number;
  failedCount: number;
  firstError?: string;
  allReady: boolean;
  words: number;
  estimatedSeconds: number;
  estimatedRemainingGeneration: number | null;
  compatible: boolean;
  supportedPrecisions: SpeechPrecision[];
  onCloseSidebar: () => void;
  onSettingInvalidateChange: (updates: Partial<SpeechStudioSettings>) => void;
  onUpdateSettings: (updates: Partial<SpeechStudioSettings>) => void;
  onPreviewVoice: () => void;
  onReadAloud: () => void;
  onGeneratePending: () => void;
  onCancelGeneration: () => void;
  onModelUnloaded: () => void;
};

export default function SpeechStudioSidebar({
  model,
  voices,
  selectedVoice,
  settings,
  isGenerating,
  previewBusy,
  previewUrl,
  previewAudioRef,
  progress,
  readyCount,
  segmentCount,
  failedCount,
  firstError,
  allReady,
  words,
  estimatedSeconds,
  estimatedRemainingGeneration,
  compatible,
  supportedPrecisions,
  onCloseSidebar,
  onSettingInvalidateChange,
  onUpdateSettings,
  onPreviewVoice,
  onReadAloud,
  onGeneratePending,
  onCancelGeneration,
  onModelUnloaded,
}: Props) {
  return (
    <aside id="tts-studio-sidebar" className="tts-side-column" aria-label="Speech settings">
      <section className="tts-panel tts-model-panel">
        <div className="tts-panel-heading">
          <div>
            <h3>Voice &amp; model</h3>
            <p>Neural voice synthesis on this device.</p>
          </div>
          <button
            type="button"
            className="tts-quiet-button tts-sidebar-close"
            onClick={onCloseSidebar}
            aria-label="Collapse voice settings sidebar"
            title="Collapse sidebar"
          >
            <PanelRightClose size={15} aria-hidden="true" />
          </button>
        </div>

        <label className="tts-field-label">
          Model
          <select
            aria-label="Speech model"
            value={model.id}
            disabled={isGenerating || previewBusy}
            onChange={event => {
              const nextModel = SPEECH_MODELS.find(item => item.id === event.target.value) ?? SPEECH_MODELS[0];
              const nextBackend = nextModel.backends.includes(settings.backend) ? settings.backend : nextModel.backends[0]!;
              const nextPrecision = nextModel.precisions.includes(settings.precision) ? settings.precision : nextModel.precisions[0]!;
              onSettingInvalidateChange({
                modelId: nextModel.id,
                voiceId: nextModel.voices[0]!.id,
                backend: nextBackend,
                precision: nextPrecision,
              });
            }}
          >
            {SPEECH_MODELS.map(item => (
              <option key={item.id} value={item.id} disabled={!isVerifiedStudioSpeechModel(item.id)}>{item.name}{isVerifiedStudioSpeechModel(item.id) ? "" : " (verification pending)"}</option>
            ))}
          </select>
        </label>
        <div className="tts-model-note">
          <span>{voices.length} English voices</span>
          <span>≈{Math.round(model.estimatedDownloadBytes / 1_000_000)} MB estimated</span>
        </div>

        <label className="tts-field-label">
          Voice
          <select
            aria-label="Neural voice"
            value={settings.voiceId}
            disabled={isGenerating || previewBusy}
            onChange={event => onSettingInvalidateChange({ voiceId: event.target.value })}
          >
            {voices.map(voice => (
              <option key={voice.id} value={voice.id}>{voice.name} · {voice.accent}</option>
            ))}
          </select>
        </label>

        <div className="tts-voice-details">
          <span>{selectedVoice?.accent} · {selectedVoice?.gender === "female" ? "Feminine voice" : "Masculine voice"}</span>
          <button
            type="button"
            className="tts-secondary-button"
            onClick={onPreviewVoice}
            disabled={previewBusy || isGenerating || !isVerifiedStudioSpeechModel(model.id)}
          >
            {previewBusy ? <LoaderCircle className="tts-spin" size={14} /> : <Play size={14} />}
            Preview
          </button>
        </div>

        {!isVerifiedStudioSpeechModel(model.id) && <p className="tts-error-note" role="status">{speechModelReadinessMessage(model.id)}</p>}
        <button
          type="button"
          className="tts-primary-button tts-read-aloud"
          onClick={isGenerating ? onCancelGeneration : onReadAloud}
          disabled={!isGenerating && (!words || !compatible || !isVerifiedStudioSpeechModel(model.id))}
        >
          {isGenerating ? <><LoaderCircle size={15} className="tts-spin" aria-hidden="true" />Cancel generation</> : <><Play size={14} aria-hidden="true" />{allReady ? "Read aloud" : "Generate & read aloud"}</>}
        </button>
        {isGenerating && <p className="tts-generation-inline" role="status">
          {progress?.phase === "loading-model" ? `Loading model${typeof progress.progress === "number" ? ` · ${Math.round(progress.progress)}%` : "…"}` : progress?.phase === "initializing-model" ? "Initializing speech model…" : progress?.phase === "queued" ? "Waiting for the speech model…" : "Generating your audio…"}
        </p>}
        {firstError && <p className="tts-error-note" role="alert">{firstError}</p>}

        {previewUrl && (
          <div className="tts-preview-player">
            <audio
              ref={previewAudioRef}
              className="tts-preview-audio"
              controls
              preload="none"
              src={previewUrl}
              aria-label={`${selectedVoice?.name} voice preview`}
            />
          </div>
        )}

        <label className="tts-range-label">
          <span>Synthesis speed <output>{settings.synthesisSpeed.toFixed(2)}×</output></span>
          <input
            type="range"
            min="0.5"
            max="2"
            step="0.05"
            value={settings.synthesisSpeed}
            disabled={isGenerating || previewBusy}
            onChange={event => onSettingInvalidateChange({ synthesisSpeed: Number(event.target.value) })}
          />
          <small>Changes how the voice is generated. Playback speed stays adjustable in transport.</small>
        </label>

        <details className="tts-advanced">
          <summary>Advanced model settings</summary>
          <div className="tts-advanced-fields">
            <label className="tts-field-label">
              Inference backend
              <select
                aria-label="Inference backend"
                value={settings.backend}
                disabled={isGenerating || previewBusy}
                onChange={event => {
                  const backend = event.target.value as SpeechBackend;
                  const supported = PRECISIONS.filter(value => checkSpeechCompatibility(model.id, backend, value).compatible);
                  onSettingInvalidateChange({
                    backend,
                    precision: supported.includes(settings.precision) ? settings.precision : backend === "wasm" ? "q8" : "fp32",
                  });
                }}
              >
                {BACKENDS.map(backend => (
                  <option key={backend} value={backend}>
                    {backend === "auto" ? "Automatic (WebGPU for real time)" : backend === "webgpu" ? "WebGPU" : "WASM · slower"}
                  </option>
                ))}
              </select>
            </label>
            <label className="tts-field-label">
              Precision
              <select
                aria-label="Inference precision"
                value={settings.precision}
                disabled={isGenerating || previewBusy}
                onChange={event => onSettingInvalidateChange({ precision: event.target.value as SpeechPrecision })}
              >
                {supportedPrecisions.map(precision => (
                  <option key={precision} value={precision}>{precision.toUpperCase()}</option>
                ))}
              </select>
            </label>
          </div>
          <p>
            {settings.backend === "wasm"
              ? "WASM can work without WebGPU, but may generate slower than playback."
              : "Automatic mode requires a usable WebGPU adapter and reports errors rather than switching to a different voice path."}
          </p>
        </details>
      </section>

      <section className="tts-panel tts-generate-panel">
        <div className="tts-panel-heading">
          <div>
            <h3>Generate</h3>
            <p>Synthesize full script or only pending/modified sections.</p>
          </div>
        </div>
        <div className="tts-generation-summary">
          <span>{segmentCount ? `${readyCount}/${segmentCount} segments` : `${words.toLocaleString()} words`}</span>
          <span>
            {isGenerating && estimatedRemainingGeneration !== null
              ? `~${formatSpeechTime(estimatedRemainingGeneration)} left`
              : `~${formatSpeechTime(estimatedSeconds)} audio`}
          </span>
        </div>

        {progress && (
          <div className="tts-loading-status" aria-live="polite">
            <LoaderCircle size={15} className="tts-spin" />
            <span>
              {progress.phase === "loading-model"
                ? `Downloading model${progress.progress === undefined ? "…" : ` · ${Math.round(progress.progress)}%`}`
                : progress.phase === "initializing-model"
                  ? "Initializing model…"
                  : progress.phase === "queued"
                    ? `Waiting in queue${progress.queueDepth ? ` · ${progress.queueDepth} jobs` : ""}`
                    : progress.phase === "generating"
                      ? "Generating speech…"
                      : "Model ready"}
            </span>
            {typeof progress.progress === "number" && (
              <progress max={100} value={progress.progress} aria-label="Model download progress" />
            )}
          </div>
        )}

        <div className="tts-generate-actions">
          {isGenerating ? (
            <button type="button" className="tts-primary-button" onClick={onCancelGeneration}>
              <Square size={16} />
              Cancel generation
            </button>
          ) : (
            <button
              type="button"
              className="tts-primary-button"
              onClick={onGeneratePending}
              disabled={!settings.text.trim() || !compatible || allReady}
            >
              {failedCount > 0 ? <RotateCcw size={16} /> : allReady ? <Check size={16} /> : <Sparkles size={16} />}
              {failedCount > 0
                ? "Retry failed & pending"
                : allReady
                  ? "All sections generated"
                  : readyCount
                    ? "Generate modified & pending"
                    : "Generate speech"}
            </button>
          )}
          {readyCount > 0 && !isGenerating && !previewBusy && (
            <button
              type="button"
              className="tts-icon-button"
              aria-label="Unload model to free memory"
              title="Unload model to free memory"
              onClick={() => {
                unloadSpeechModel(model.id);
                onModelUnloaded();
              }}
            >
              <Square size={15} />
            </button>
          )}
        </div>

        {failedCount > 0 && (
          <p className="tts-error-note">
            <CircleAlert size={15} />
            {firstError ?? "A segment could not be generated."}
          </p>
        )}

        <label className="tts-private-toggle">
          <input
            type="checkbox"
            checked={settings.saveDraft}
            onChange={event => onUpdateSettings({ saveDraft: event.target.checked })}
          />
          <span>
            <strong>Save this draft on this device</strong>
            <small>Off by default. Saved text remains in this browser until you clear it.</small>
          </span>
        </label>
      </section>

      <div className="tts-privacy-note">
        <span className="tts-privacy-dot" />
        <span>No account · no generation quota · text stays on your device</span>
      </div>
    </aside>
  );
}
