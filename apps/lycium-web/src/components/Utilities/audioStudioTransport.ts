"use client";

import { useEffect, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import type { AudioMeterReading } from "../../runtime/audioStudioAudioEngine";
import { AudioStudioAudioEngine } from "../../runtime/audioStudioAudioEngine";
import { renderAudioProjectWav } from "../../runtime/audioStudioRender";
import { getAudioProjectDurationUs, type AudioProject } from "../../runtime/audioStudioModel";
import { downloadBlob, filenameStem, formatTime } from "./audioStudioHelpers";

type TimeRange = { startUs: number; endUs: number };
type StateSetter<T> = Dispatch<SetStateAction<T>>;

type AudioStudioTransportOptions = {
  engine: AudioStudioAudioEngine;
  project: AudioProject;
  playheadUs: number;
  setPlayheadUs: StateSetter<number>;
  playing: boolean;
  setPlaying: StateSetter<boolean>;
  setRecording: StateSetter<boolean>;
  setRecordSeconds: StateSetter<number>;
  setMeter: StateSetter<AudioMeterReading>;
  recordingStartedAtRef: MutableRefObject<number>;
  recorderRef: MutableRefObject<MediaRecorder | null>;
  recordingStreamRef: MutableRefObject<MediaStream | null>;
  recordingChunksRef: MutableRefObject<Blob[]>;
  selection: TimeRange;
  exportSelection: boolean;
  outputRate: number;
  outputChannels: 1 | 2;
  selectedExportName: string;
  setBusy: StateSetter<boolean>;
  setRenderProgress: StateSetter<number | null>;
  setErrorMessage: StateSetter<string>;
  setStatusMessage: StateSetter<string>;
  handleImportFiles: (files: FileList | File[]) => Promise<void>;
};

export function disposeAudioStudioRecording(
  recorderRef: MutableRefObject<MediaRecorder | null>,
  recordingStreamRef: MutableRefObject<MediaStream | null>,
  recordingStartedAtRef: MutableRefObject<number>,
) {
  const recorder = recorderRef.current;
  if (recorder) {
    recorder.ondataavailable = null;
    recorder.onstop = null;
    recorder.onerror = null;
    if (recorder.state !== "inactive") recorder.stop();
  }
  recordingStreamRef.current?.getTracks().forEach(track => track.stop());
  recordingStreamRef.current = null;
  recordingStartedAtRef.current = 0;
}

export function useAudioStudioTransport(options: AudioStudioTransportOptions) {
  const {
    engine, project, playheadUs, setPlayheadUs, playing, setPlaying,
    setRecording, setRecordSeconds, setMeter, recordingStartedAtRef, recorderRef,
    recordingStreamRef, recordingChunksRef, selection, exportSelection, outputRate,
    outputChannels, selectedExportName, setBusy, setRenderProgress, setErrorMessage,
    setStatusMessage, handleImportFiles,
  } = options;

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (engine.playing()) {
        setPlayheadUs(engine.currentTimeUs());
        setMeter(engine.meter());
        if (!engine.playing()) setPlaying(false);
      }
      if (recordingStartedAtRef.current) setRecordSeconds((Date.now() - recordingStartedAtRef.current) / 1000);
    }, 45);
    return () => window.clearInterval(timer);
  }, [engine, recordingStartedAtRef, setMeter, setPlayheadUs, setPlaying, setRecordSeconds]);

  useEffect(() => {
    if (!playing) return;
    const handle = window.setInterval(() => {
      if (!engine.playing()) setPlaying(false);
    }, 120);
    return () => window.clearInterval(handle);
  }, [engine, playing, setPlaying]);

  const togglePlay = async () => {
    setErrorMessage("");
    if (engine.playing()) { setPlayheadUs(engine.pause()); setPlaying(false); return; }
    try {
      await engine.play(project, playheadUs, () => { setPlaying(false); setPlayheadUs(getAudioProjectDurationUs(project)); });
      setPlaying(engine.playing());
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Audio playback could not start.");
      setPlaying(false);
    }
  };

  const seek = (timeUs: number) => {
    const bounded = Math.max(0, Math.min(getAudioProjectDurationUs(project), Math.round(timeUs)));
    const wasPlaying = engine.playing();
    engine.pause(); setPlaying(false); setPlayheadUs(bounded);
    if (wasPlaying) void engine.play(project, bounded, () => {
      setPlaying(false); setPlayheadUs(getAudioProjectDurationUs(project));
    }).then(() => setPlaying(engine.playing())).catch(error => {
      setErrorMessage(error instanceof Error ? error.message : "Playback could not resume.");
    });
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setErrorMessage("This browser does not support microphone recording."); return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      recordingStreamRef.current = stream; recorderRef.current = recorder; recordingChunksRef.current = [];
      recorder.ondataavailable = event => { if (event.data.size) recordingChunksRef.current.push(event.data); };
      recorder.onerror = () => setErrorMessage("Recording stopped because the microphone returned an error.");
      recorder.onstop = async () => {
        const blob = new Blob(recordingChunksRef.current, { type: recorder.mimeType || "audio/webm" });
        stream.getTracks().forEach(track => track.stop());
        recordingStreamRef.current = null; recorderRef.current = null; recordingStartedAtRef.current = 0; setRecording(false);
        if (!blob.size) { setErrorMessage("No audio was captured. Check microphone permission and try again."); return; }
        await handleImportFiles([new File([blob], `Recording ${new Date().toLocaleString()}.${recorder.mimeType.includes("mp4") ? "m4a" : "webm"}`, { type: blob.type })]);
      };
      recorder.start(250); recordingStartedAtRef.current = Date.now(); setRecordSeconds(0); setRecording(true);
      setStatusMessage("Recording from microphone"); setErrorMessage("");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Microphone access was denied or is unavailable.");
    }
  };

  const stopRecording = () => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    else { recordingStreamRef.current?.getTracks().forEach(track => track.stop()); setRecording(false); }
  };

  const exportWav = async () => {
    setBusy(true); setRenderProgress(0); setErrorMessage(""); setStatusMessage("Rendering WAV…");
    try {
      const range = exportSelection && selection.endUs > selection.startUs ? selection : {};
      const result = await renderAudioProjectWav(project, engine.getDecodedAssets(), {
        sampleRate: outputRate, channels: outputChannels, ...range, onProgress: setRenderProgress,
      });
      downloadBlob(result.blob, `${filenameStem(selectedExportName.trim() || project.name)}.wav`);
      setStatusMessage(`WAV ready · ${formatTime(result.report.durationUs)} · ${result.report.clippedFrames ? `${result.report.clippedFrames} clipped frames` : "no clipping"}`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "WAV export failed.");
    } finally { setBusy(false); setRenderProgress(null); }
  };

  return { togglePlay, seek, startRecording, stopRecording, exportWav };
}
