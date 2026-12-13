"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  SPEECH_MODELS,
  checkSpeechCompatibility,
  generateSpeech,
  getSpeechDiagnostics,
  listSpeechVoices,
  loadSpeechModel,
  subscribeSpeechDiagnostics,
  type SpeechDiagnostics,
  type SpeechPrecision,
  type SpeechProgress,
} from "../../runtime/speechService";
import { assembleMp3, assembleWav } from "./textToSpeechAudio";
import { isVerifiedStudioSpeechModel, speechModelReadinessMessage } from "../../runtime/speechModelReadiness";
import {
  DEFAULT_SETTINGS,
  estimateGeneratedAudioSeconds,
  extensionlessSpeechFilename,
  formatSpeechTime,
  readSpeechStudioSettings,
  STORAGE_KEY,
  type SpeechStudioSettings,
} from "./textToSpeechReaderSettings";
import {
  deriveSectionStatus,
  flattenSectionSegments,
  invalidateSectionsForSettingsChange,
  markSectionPendingForRegeneration,
  reconcileSpeechSections,
  type SpeechSection,
} from "./textToSpeechSections";

const PREVIEW_TEXT = "A clear voice can make a long passage easier to follow. This is a short sample of the selected speaker.";
const PRECISIONS: SpeechPrecision[] = ["fp32", "fp16", "q8", "q4", "q4f16"];
export type SpeechPlaybackState = "idle" | "playing" | "paused" | "speed-reading" | "speed-paused";

export function useSpeechStudioSession() {
  const [settings, setSettings] = useState<SpeechStudioSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [sections, setSections] = useState<SpeechSection[]>([]);
  const [selectedSectionIds, setSelectedSectionIds] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState<SpeechProgress | null>(null);
  const [status, setStatus] = useState("");
  const [playback, setPlayback] = useState<SpeechPlaybackState>("idle");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [currentDuration, setCurrentDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");
  const [exporting, setExporting] = useState(false);
  const [diagnostics, setDiagnostics] = useState<SpeechDiagnostics>(() => getSpeechDiagnostics());

  const audioRef = useRef<HTMLAudioElement>(null);
  const previewAudioRef = useRef<HTMLAudioElement>(null);
  const playbackIntent = useRef(false);
  const playbackStarted = useRef(false);
  const generationController = useRef<AbortController | null>(null);
  const previewController = useRef<AbortController | null>(null);
  const generationJob = useRef(0);
  const previewUrlRef = useRef("");
  const audioUrlRef = useRef("");
  const expectedSeek = useRef<number | null>(null);
  const waitForNext = useRef(false);
  const preservePlaybackOnSourceChange = useRef(false);
  const activeTarget = useRef<{ sectionIndex: number; chunkIndex: number } | null>(null);

  const model = SPEECH_MODELS.find(item => item.id === settings.modelId) ?? SPEECH_MODELS[0];
  const voices = useMemo(() => listSpeechVoices(model.id), [model.id]);
  const selectedVoice = voices.find(voice => voice.id === settings.voiceId) ?? voices[0];
  const segments = useMemo(() => flattenSectionSegments(sections), [sections]);
  const selectedIdSet = useMemo(() => new Set(sections.filter(s => selectedSectionIds.includes(s.id)).map(s => s.id)), [sections, selectedSectionIds]);
  const estimatedSeconds = estimateGeneratedAudioSeconds(settings.text, settings.synthesisSpeed);

  const readyDuration = useMemo(() => {
    let seconds = 0;
    for (const segment of segments) {
      if (segment.status !== "ready" || !segment.durationSeconds) break;
      seconds += segment.durationSeconds;
    }
    return seconds;
  }, [segments]);

  const elapsedDuration = useMemo(() => {
    let total = 0;
    for (let index = 0; index < Math.min(currentIndex, segments.length); index += 1) {
      total += segments[index]!.durationSeconds ?? 0;
    }
    return total + currentTime;
  }, [currentIndex, currentTime, segments]);

  const readyCount = segments.filter(segment => segment.status === "ready").length;
  const failedCount = segments.filter(segment => segment.status === "error").length;
  const allReady = segments.length > 0 && readyCount === segments.length;
  const currentSegment = segments[currentIndex];
  const supportedPrecisions = PRECISIONS.filter(precision => checkSpeechCompatibility(model.id, settings.backend, precision).compatible);
  const compatibility = checkSpeechCompatibility(model.id, settings.backend, settings.precision);

  useEffect(() => {
    const initial = readSpeechStudioSettings();
    setSettings(initial);
    setSections(reconcileSpeechSections([], initial.text));
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...settings, text: settings.saveDraft ? settings.text : "" }));
    } catch {
      setStatus("Browser storage is full. Your draft is still available until you leave this page.");
    }
  }, [loaded, settings]);

  useEffect(() => subscribeSpeechDiagnostics(setDiagnostics), []);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
    audio.playbackRate = settings.playbackSpeed;
  }, [settings.playbackSpeed, volume]);

  useEffect(() => () => {
    generationController.current?.abort();
    previewController.current?.abort();
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  useEffect(() => {
    if (!currentSegment?.audio) {
      const audio = audioRef.current;
      if (audio) { audio.pause(); audio.removeAttribute("src"); audio.load(); }
      return;
    }
    const url = URL.createObjectURL(currentSegment.audio);
    audioUrlRef.current = url;
    const audio = audioRef.current;
    if (audio) { audio.src = url; audio.load(); }
    return () => {
      if (audioUrlRef.current === url) audioUrlRef.current = "";
      URL.revokeObjectURL(url);
    };
  }, [currentSegment?.audio]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || playback !== "playing" || !currentSegment?.audio) return;
    if (expectedSeek.current !== null && audio.readyState >= HTMLMediaElement.HAVE_METADATA) {
      audio.currentTime = Math.min(expectedSeek.current, audio.duration || expectedSeek.current);
      expectedSeek.current = null;
    }
    void audio.play().catch(error => {
      setPlayback("paused");
      setStatus(`Audio could not start: ${error instanceof Error ? error.message : "browser playback failed"}`);
    });
  }, [currentSegment?.audio, playback]);

  useEffect(() => {
    if (!waitForNext.current) return;
    const next = segments[currentIndex + 1];
    if (next?.status === "ready") {
      waitForNext.current = false;
      preservePlaybackOnSourceChange.current = true;
      setCurrentIndex(index => index + 1);
      setStatus("Continuing playback with the next generated segment.");
    } else if (next?.status === "error") {
      waitForNext.current = false;
      playbackIntent.current = false;
      playbackStarted.current = false;
      setPlayback("paused");
      setStatus("Playback paused at the failed segment. Retry that section to continue.");
    } else if (!next && !isGenerating) {
      waitForNext.current = false;
      playbackIntent.current = false;
      playbackStarted.current = false;
      setPlayback("idle");
      setStatus("Speech generation and playback are complete.");
    }
  }, [currentIndex, isGenerating, segments]);

  const updateSettings = useCallback((updates: Partial<SpeechStudioSettings>) => setSettings(current => ({ ...current, ...updates })), []);

  const stopAudio = useCallback(() => {
    playbackIntent.current = false;
    playbackStarted.current = false;
    setPlayback("idle");
    waitForNext.current = false;
    if (audioRef.current) { audioRef.current.pause(); audioRef.current.currentTime = 0; }
    setCurrentTime(0);
  }, []);

  const cancelGeneration = useCallback(() => {
    if (!playbackStarted.current) playbackIntent.current = false;
    generationJob.current += 1;
    generationController.current?.abort();
    generationController.current = null;
    activeTarget.current = null;
    setIsGenerating(false);
    setSections(current =>
      current.map(section => {
        const chunks = section.chunks.map(chunk => (chunk.status === "generating" ? { ...chunk, status: "pending" as const } : chunk));
        return { ...section, chunks, status: deriveSectionStatus(chunks, section.hadGeneratedAudio) };
      }),
    );
    setProgress(null);
    setStatus("Generation canceled. Completed sections stay ready.");
  }, []);

  const updateScriptText = (text: string) => {
    if (generationController.current) cancelGeneration();
    stopAudio();
    setSections(current => reconcileSpeechSections(current, text));
    setCurrentIndex(0);
    setSettings(current => ({ ...current, text }));
    setStatus("");
  };

  const applySettingInvalidation = (updates: Partial<SpeechStudioSettings>) => {
    stopAudio();
    setSections(current => invalidateSectionsForSettingsChange(current));
    setCurrentIndex(0);
    setCurrentDuration(0);
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewAudioRef.current?.pause();
    previewAudioRef.current?.removeAttribute("src");
    previewUrlRef.current = "";
    setPreviewUrl("");
    updateSettings(updates);
    setStatus("Voice settings changed. Existing sections are marked modified for regeneration.");
  };

  const runGeneration = async (explicitSectionIndices?: number[]) => {
    const text = settings.text.trim();
    if (!text) { setStatus("Paste or type text to generate speech."); return; }
    if (isGenerating) return;
    if (!isVerifiedStudioSpeechModel(model.id)) {
      setStatus(speechModelReadinessMessage(model.id));
      setProgress(null);
      return;
    }

    const working = sections.length ? sections.map(s => ({ ...s, chunks: s.chunks.map(c => ({ ...c })) })) : reconcileSpeechSections([], text);
    const targetSet = explicitSectionIndices ? new Set(explicitSectionIndices) : null;
    if (targetSet) {
      targetSet.forEach(idx => {
        if (working[idx]) working[idx] = markSectionPendingForRegeneration(working[idx]!);
      });
    }
    const indicesToGenerate = working
      .map((section, idx) => (targetSet ? (targetSet.has(idx) ? idx : -1) : section.status !== "generated" ? idx : -1))
      .filter(idx => idx >= 0);

    if (!indicesToGenerate.length) {
      setStatus("All matching sections are already generated.");
      return;
    }

    setSections(working);
    const job = ++generationJob.current;
    const controller = new AbortController();
    generationController.current = controller;
    setIsGenerating(true);
    setStatus("Loading the local speech model…");
    setProgress({ phase: "loading-model" });

    try {
      await loadSpeechModel(model.id, {
        backend: settings.backend,
        precision: settings.precision,
        signal: controller.signal,
        onProgress: value => {
          if (generationJob.current === job) {
            setProgress(value);
            setStatus(value.phase === "loading-model" ? "Downloading speech model files…" : value.phase === "initializing-model" ? "Initializing the speech model…" : "Speech model is ready.");
          }
        },
      });

      for (const sIdx of indicesToGenerate) {
        const section = working[sIdx]!;
        for (let cIdx = 0; cIdx < section.chunks.length; cIdx += 1) {
          if (controller.signal.aborted || generationJob.current !== job) return;
          if (!targetSet && section.chunks[cIdx]!.status === "ready") continue;

          activeTarget.current = { sectionIndex: sIdx, chunkIndex: cIdx };
          section.chunks[cIdx] = { ...section.chunks[cIdx]!, status: "generating", error: undefined };
          section.status = deriveSectionStatus(section.chunks, section.hadGeneratedAudio);
          setSections([...working]);
          setStatus(`Generating section ${sIdx + 1} (${cIdx + 1}/${section.chunks.length})…`);

          const generated = await generateSpeech(section.chunks[cIdx]!.text, {
            modelId: model.id,
            voiceId: settings.voiceId,
            backend: settings.backend,
            precision: settings.precision,
            speed: settings.synthesisSpeed,
            signal: controller.signal,
            priority: 0,
            onProgress: value => {
              if (generationJob.current === job && value.phase === "generating") {
                setStatus(`Generating section ${sIdx + 1} (${cIdx + 1}/${section.chunks.length})…`);
              }
            },
          });
          if (controller.signal.aborted || generationJob.current !== job) return;

          section.chunks[cIdx] = { ...section.chunks[cIdx]!, status: "ready", audio: generated.audio, durationSeconds: generated.durationSeconds, error: undefined };
          if (section.chunks.every(chunk => chunk.status === "ready")) {
            section.hadGeneratedAudio = true;
            section.error = undefined;
          }
          section.status = deriveSectionStatus(section.chunks, section.hadGeneratedAudio);
          setSections([...working]);
          if (playbackIntent.current && !playbackStarted.current) {
            const firstReady = flattenSectionSegments(working).findIndex(segment => segment.status === "ready");
            if (firstReady >= 0) {
              playbackStarted.current = true;
              setCurrentIndex(firstReady);
              setPlayback("playing");
              setStatus("Playing the first ready section while the rest of your script generates…");
            }
          }
        }
      }
      if (generationJob.current === job) {
        setStatus(targetSet ? "Selected section regeneration complete." : "All speech sections are generated and ready to play or export.");
      }
    } catch (error) {
      if (controller.signal.aborted || generationJob.current !== job) return;
      if (!playbackStarted.current) playbackIntent.current = false;
      const reason = error instanceof Error ? error.message : "Unknown speech generation error.";
      const target = activeTarget.current;
      if (target && working[target.sectionIndex]) {
        const failedSection = working[target.sectionIndex]!;
        const failedChunk = failedSection.chunks[target.chunkIndex];
        if (failedChunk) failedSection.chunks[target.chunkIndex] = { ...failedChunk, status: "error", error: reason };
        failedSection.status = deriveSectionStatus(failedSection.chunks, failedSection.hadGeneratedAudio);
        failedSection.error = reason;
        setSections([...working]);
      }
      setStatus(`Speech generation stopped: ${reason}`);
    } finally {
      if (generationJob.current === job) {
        generationController.current = null;
        activeTarget.current = null;
        setIsGenerating(false);
        setProgress(null);
      }
    }
  };

  const previewSelectedVoice = async () => {
    if (previewBusy || isGenerating) return;
    previewController.current?.abort();
    const controller = new AbortController();
    previewController.current = controller;
    setPreviewBusy(true);
    setStatus(`Preparing ${selectedVoice?.name ?? "voice"} preview…`);
    try {
      const segment = await generateSpeech(PREVIEW_TEXT, {
        modelId: model.id,
        voiceId: settings.voiceId,
        backend: settings.backend,
        precision: settings.precision,
        speed: settings.synthesisSpeed,
        signal: controller.signal,
        useCache: true,
      });
      if (controller.signal.aborted) return;
      const nextUrl = URL.createObjectURL(segment.audio);
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = nextUrl;
      setPreviewUrl(nextUrl);
      const previewAudio = previewAudioRef.current;
      if (previewAudio) {
        previewAudio.src = nextUrl;
        void previewAudio.play().catch(() => setStatus("Voice preview is ready. Press play in the sidebar to listen."));
      }
      setStatus(`Preview ready · ${selectedVoice?.name} · ${formatSpeechTime(segment.durationSeconds)}`);
    } catch (error) {
      if (!controller.signal.aborted) setStatus(`Voice preview failed: ${error instanceof Error ? error.message : "unknown error"}`);
    } finally {
      if (previewController.current === controller) previewController.current = null;
      setPreviewBusy(false);
    }
  };

  const playGenerated = () => {
    const readyAt = segments[currentIndex]?.status === "ready" ? currentIndex : segments.findIndex(segment => segment.status === "ready");
    if (readyAt < 0) { setStatus("Generate at least one speech section before playback."); return; }
    if (readyAt !== currentIndex) setCurrentIndex(readyAt);
    waitForNext.current = false;
    setPlayback("playing");
    setStatus(isGenerating ? "Playing completed sections while generation continues." : "Playing generated speech.");
  };

  const readAloud = () => {
    playbackIntent.current = true;
    playbackStarted.current = false;
    const readyAt = segments.findIndex(segment => segment.status === "ready");
    if (readyAt >= 0) {
      playbackStarted.current = true;
      playGenerated();
    }
    if (!allReady) void runGeneration();
  };

  const pausePlayback = () => {
    playbackIntent.current = false;
    playbackStarted.current = false;
    waitForNext.current = false;
    audioRef.current?.pause();
    setPlayback("paused");
  };

  const seekToTime = (requested: number, resume = playback === "playing") => {
    if (readyDuration <= 0) return;
    let target = Math.max(0, Math.min(readyDuration, requested));
    let index = 0;
    while (index < segments.length - 1) {
      const duration = segments[index]!.durationSeconds ?? 0;
      if (segments[index]!.status !== "ready" || target < duration) break;
      target -= duration;
      index += 1;
    }
    if (segments[index]?.status !== "ready") return;
    if (index === currentIndex) {
      expectedSeek.current = null;
      if (audioRef.current) audioRef.current.currentTime = target;
    } else {
      expectedSeek.current = target;
      preservePlaybackOnSourceChange.current = true;
      setCurrentIndex(index);
    }
    setCurrentTime(target);
    if (resume) setPlayback("playing");
    else { setPlayback("paused"); audioRef.current?.pause(); }
  };

  const onSegmentEnded = () => {
    const next = segments[currentIndex + 1];
    if (next?.status === "ready") {
      preservePlaybackOnSourceChange.current = true;
      setCurrentIndex(index => index + 1);
      setPlayback("playing");
    } else if (isGenerating) {
      waitForNext.current = true;
      setStatus("Buffering the next segment while it generates…");
    } else if (next?.status === "error") {
      setPlayback("paused");
      setStatus("Playback paused at a failed section. Regenerate to continue.");
    } else {
      playbackIntent.current = false;
      playbackStarted.current = false;
      setPlayback("idle");
      setStatus("Speech playback complete.");
    }
  };

  const exportAudio = async () => {
    if (!allReady || exporting) return;
    setExporting(true);
    const baseName = extensionlessSpeechFilename(settings.filename);
    const totalSeconds = segments.reduce((sum, segment) => sum + (segment.durationSeconds ?? 0), 0);
    setStatus(settings.exportFormat === "mp3" ? `Encoding MP3 at ${settings.mp3Bitrate} kbps…` : "Assembling the complete WAV file…");
    try {
      const blobs = segments.map(segment => segment.audio!);
      const fileBlob =
        settings.exportFormat === "mp3"
          ? await assembleMp3(blobs, {
              kbps: settings.mp3Bitrate,
              metadata: {
                title: baseName,
                artist: selectedVoice ? `${model.name} · ${selectedVoice.name}` : model.name,
                durationSeconds: totalSeconds,
              },
            })
          : await assembleWav(blobs);
      const ext = settings.exportFormat === "mp3" ? "mp3" : "wav";
      const url = URL.createObjectURL(fileBlob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${baseName}.${ext}`;
      anchor.click();
      URL.revokeObjectURL(url);
      setStatus(
        settings.exportFormat === "mp3"
          ? `Downloaded ${anchor.download} (${settings.mp3Bitrate} kbps MP3) · ${formatSpeechTime(totalSeconds)}`
          : `Downloaded ${anchor.download} (WAV) · ${formatSpeechTime(totalSeconds)}`,
      );
    } catch (error) {
      setStatus(`${settings.exportFormat.toUpperCase()} export failed: ${error instanceof Error ? error.message : "unknown error"}`);
    } finally {
      setExporting(false);
    }
  };

  return {
    model, voices, selectedVoice, settings, loaded, sections, selectedIdSet, setSelectedSectionIds,
    segments, isGenerating, progress, status, setStatus, playback, setPlayback, currentIndex,
    currentSegment, currentDuration, setCurrentDuration, setCurrentTime, elapsedDuration,
    readyDuration, estimatedSeconds, readyCount, failedCount, allReady, volume, setVolume,
    previewBusy, previewUrl, exporting, diagnostics, supportedPrecisions, compatibility,
    audioRef, previewAudioRef, expectedSeek, waitForNext, preservePlaybackOnSourceChange,
    updateSettings, stopAudio, cancelGeneration, updateScriptText, applySettingInvalidation,
    runGeneration, previewSelectedVoice, playGenerated, readAloud, pausePlayback, seekToTime, onSegmentEnded, exportAudio,
  };
}
