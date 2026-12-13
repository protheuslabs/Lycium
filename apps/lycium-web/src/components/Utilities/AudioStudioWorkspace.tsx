"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  Activity, AudioLines, Check, ChevronDown, CircleStop, Copy, Download, FileAudio2, FolderOpen,
  Headphones, LoaderCircle, Mic, Pause, Play, Plus, Redo2, Save, Scissors, SkipBack, SkipForward,
  SlidersHorizontal, Square, Trash2, Undo2, Upload, Volume2, X,
} from "lucide-react";
import { commitHistory, createHistory, redoHistory, undoHistory } from "../Sandbox/documentHistory";
import {
  addAudioAsset, audioClipDurationUs, audioStudioAgentApi, createAudioClip, createAudioTrack,
  createEmptyAudioProject, cropAudioProjectToRange,
  getAudioProjectDurationUs, moveAudioClip, resizeAudioClip,
  type AudioClip, type AudioEffect,
  type AudioProject, type AudioStudioCommand,
} from "../../runtime/audioStudioModel";
import { AudioStudioAudioEngine, type AudioMeterReading } from "../../runtime/audioStudioAudioEngine";
import { renderAudioProjectWav } from "../../runtime/audioStudioRender";
import {
  createAudioProjectArchive, deleteAudioProject, duplicateAudioProject, listAudioProjects, loadAudioProject,
  readAudioProjectArchive, saveAudioProject, type AudioProjectSummary,
} from "../../runtime/audioStudioStorage";
import "./audioStudio.css";

const HEADER_WIDTH = 184;
const AUTOSAVE_DELAY_MS = 900;
const LAST_PROJECT_KEY = "lycium-audio-studio-last-project";

function makeId(prefix: string): string {
  const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${id}`;
}

function formatTime(timeUs: number): string {
  const totalSeconds = Math.max(0, Math.floor(timeUs / 1_000_000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor(totalSeconds / 60) % 60;
  const seconds = totalSeconds % 60;
  const fraction = Math.floor((Math.max(0, timeUs) % 1_000_000) / 100_000);
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${fraction}` : `${minutes}:${String(seconds).padStart(2, "0")}.${fraction}`;
}

function filenameStem(fileName: string): string { return fileName.replace(/\.[^.]+$/, "").trim() || "Audio"; }

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function ChannelWaveform({ clip, envelope, color }: { clip: AudioClip; envelope: AudioAssetEnvelope; color: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const draw = () => {
      const bounds = canvas.getBoundingClientRect();
      const ratio = Math.max(1, window.devicePixelRatio || 1);
      const width = Math.max(1, Math.floor(bounds.width * ratio));
      const height = Math.max(1, Math.floor(bounds.height * ratio));
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
      const context = canvas.getContext("2d");
      if (!context) return;
      context.clearRect(0, 0, width, height);
      context.fillStyle = color;
      const count = envelope.channels[0]?.min.length ?? 0;
      if (!count) return;
      const clipStart = Math.max(0, Math.floor(clip.sourceStartUs / Math.max(1, envelope.durationSeconds * 1_000_000) * count));
      const clipEnd = Math.min(count, Math.ceil(clip.sourceEndUs / Math.max(1, envelope.durationSeconds * 1_000_000) * count));
      const rows = Math.min(envelope.channels.length, 2);
      const rowHeight = height / rows;
      const step = Math.max(1, Math.ceil(width / 3));
      for (let row = 0; row < rows; row += 1) {
        const channel = envelope.channels[row]!;
        const center = rowHeight * (row + .5);
        for (let x = 0; x < width; x += step) {
          const progress = x / width;
          const index = Math.min(count - 1, clipStart + Math.floor(progress * Math.max(1, clipEnd - clipStart)));
          const min = channel.min[index] ?? 0;
          const max = channel.max[index] ?? 0;
          const amplitude = Math.max(1, rowHeight * .44);
          const top = center - max * amplitude;
          const bottom = center - min * amplitude;
          context.fillRect(x, top, Math.max(1, step * .72), Math.max(1, bottom - top));
        }
      }
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [clip.sourceStartUs, clip.sourceEndUs, envelope, color]);
  return <canvas ref={canvasRef} className="audio-studio-waveform" aria-label="Audio waveform preview" />;
}

type AudioAssetEnvelope = AudioProject["assets"][number]["waveform"];

type DragState = {
  pointerId: number;
  mode: "select" | "move" | "trim-left" | "trim-right";
  startX: number;
  initialTimeUs: number;
  clip?: AudioClip;
  trackId?: string;
};

function BufferedRange({ value, min, max, step, label, onCommit, onLiveChange }: { value: number; min: number; max: number; step: number; label: string; onCommit: (value: number) => void; onLiveChange?: (value: number) => void }) {
  const [draft, setDraft] = useState<{ base: number; value: number } | null>(null);
  const current = draft?.base === value ? draft.value : value;
  const commit = () => { if (current !== value) onCommit(current); };
  return <input aria-label={label} type="range" min={min} max={max} step={step} value={current} onChange={event => { const next = Number(event.target.value); setDraft({ base: value, value: next }); onLiveChange?.(next); }} onPointerUp={commit} onKeyUp={commit} onBlur={commit}/>;
}

export function AudioStudioWorkspace() {
  const [engine] = useState(() => new AudioStudioAudioEngine());
  const [history, setHistory] = useState(() => createHistory(createEmptyAudioProject(makeId("project"))));
  const project = history.present;
  const [assetBlobs, setAssetBlobs] = useState<Map<string, Blob>>(() => new Map());
  const [recentProjects, setRecentProjects] = useState<AudioProjectSummary[]>([]);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [playheadUs, setPlayheadUs] = useState(0);
  const [selection, setSelection] = useState<{ startUs: number; endUs: number }>({ startUs: 0, endUs: 0 });
  const [pxPerSecond, setPxPerSecond] = useState(90);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const [statusMessage, setStatusMessage] = useState("Ready");
  const [errorMessage, setErrorMessage] = useState("");
  const [meter, setMeter] = useState<AudioMeterReading>({ peak: 0, clipped: false, left: 0, right: 0 });
  const [renderProgress, setRenderProgress] = useState<number | null>(null);
  const [outputRate, setOutputRate] = useState(48_000);
  const [outputChannels, setOutputChannels] = useState<1 | 2>(2);
  const [exportSelection, setExportSelection] = useState(false);
  const [draftProject, setDraftProject] = useState<AudioProject | null>(null);
  const [showAssetPanel, setShowAssetPanel] = useState(true);
  const [showInspector, setShowInspector] = useState(true);
  const [selectedExportName, setSelectedExportName] = useState("audio-mix");
  const [projectNameDraft, setProjectNameDraft] = useState(project.name);
  const [clipNameDraft, setClipNameDraft] = useState("");
  const [trackNameDrafts, setTrackNameDrafts] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const archiveInputRef = useRef<HTMLInputElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const clipboardRef = useRef<AudioClip[]>([]);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const recordingStartedAtRef = useRef(0);
  const historyRef = useRef(history);
  const saveRevisionRef = useRef(0);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => { historyRef.current = history; }, [history]);
  useEffect(() => { setProjectNameDraft(project.name); }, [project.id, project.name]);

  const currentProject = draftProject ?? project;
  const clips = currentProject.clips;
  const tracks = useMemo(() => [...currentProject.tracks].sort((a, b) => a.order - b.order), [currentProject.tracks]);
  const selectedClip = clips.find(clip => clip.id === selectedClipId) ?? null;
  useEffect(() => { setClipNameDraft(selectedClip?.name ?? ""); }, [selectedClip?.id, selectedClip?.name]);
  const selectedAsset = selectedClip ? currentProject.assets.find(asset => asset.id === selectedClip.assetId) ?? null : null;
  const durationUs = Math.max(getAudioProjectDurationUs(currentProject), 5_000_000);
  const timelineWidth = HEADER_WIDTH + (durationUs / 1_000_000 + 3) * pxPerSecond;

  const refreshRecent = useCallback(async () => {
    try { setRecentProjects(await listAudioProjects()); }
    catch (error) { setStatusMessage(error instanceof Error ? error.message : "Local project storage is unavailable."); }
  }, []);

  const pauseForEdit = useCallback(() => {
    if (!engine.playing()) return;
    const positionUs = engine.pause();
    setPlaying(false);
    setPlayheadUs(positionUs);
  }, [engine]);

  const setProject = useCallback((next: AudioProject, label: string) => {
    pauseForEdit();
    setDraftProject(null);
    setHistory(previous => commitHistory(previous, { ...next, updatedAt: new Date().toISOString() }));
    setStatusMessage(label);
  }, [pauseForEdit]);

  const executeCommands = useCallback((commands: readonly AudioStudioCommand[], label: string) => {
    const result = audioStudioAgentApi.execute(historyRef.current.present, commands);
    if (!result.ok) { setErrorMessage(result.error.message); return false; }
    setProject(result.project, label);
    setErrorMessage("");
    return true;
  }, [setProject]);

  const saveCurrent = useCallback(async (
    snapshot: AudioProject = historyRef.current.present,
    blobs: ReadonlyMap<string, Blob> = engine.getAssetBlobs().size ? engine.getAssetBlobs() : assetBlobs,
    revision = ++saveRevisionRef.current,
  ) => {
    if (revision === saveRevisionRef.current) setSaveState("saving");
    const operation = saveQueueRef.current.catch(() => undefined).then(async () => {
      if (revision !== saveRevisionRef.current) return;
      try {
        await saveAudioProject(snapshot, blobs);
        if (revision !== saveRevisionRef.current) return;
        localStorage.setItem(LAST_PROJECT_KEY, snapshot.id);
        setSaveState("saved");
        void refreshRecent();
      } catch (error) {
        if (revision !== saveRevisionRef.current) return;
        setSaveState("error");
        setErrorMessage(error instanceof Error ? error.message : "Audio project could not be saved.");
      }
    });
    saveQueueRef.current = operation.then(() => undefined, () => undefined);
    await operation;
  }, [assetBlobs, engine, refreshRecent]);

  const loadBundle = useCallback(async (id: string) => {
    setBusy(true); setErrorMessage("");
    try {
      await saveAudioProject(historyRef.current.present, engine.getAssetBlobs().size ? engine.getAssetBlobs() : assetBlobs);
      const bundle = await loadAudioProject(id);
      if (!bundle) throw new Error("That saved audio project could not be found.");
      const blobs = new Map(bundle.assets);
      for (const asset of bundle.project.assets) {
        const blob = blobs.get(asset.id)!;
        const file = new File([blob], asset.fileName, { type: asset.mediaType });
        const decoded = await engine.importFile(file, asset.id);
        engine.registerAsset({ ...decoded, asset });
      }
      engine.releaseUnusedAssets(new Set(bundle.project.assets.map(asset => asset.id)));
      setHistory(createHistory(bundle.project));
      setAssetBlobs(blobs);
      localStorage.setItem(LAST_PROJECT_KEY, bundle.project.id);
      setSelectedClipId(null); setSelectedTrackId(bundle.project.tracks[0]?.id ?? null); setPlayheadUs(0); setSelection({ startUs: 0, endUs: 0 });
      setStatusMessage(`Opened ${bundle.project.name}`);
      setSaveState("saved");
    } catch (error) { setErrorMessage(error instanceof Error ? error.message : "The audio project could not be opened."); }
    finally { setBusy(false); void refreshRecent(); }
  }, [assetBlobs, engine, refreshRecent]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const saved = await listAudioProjects();
        if (cancelled) return;
        setRecentProjects(saved);
        const lastId = localStorage.getItem(LAST_PROJECT_KEY);
        if (lastId && saved.some(item => item.id === lastId)) {
          const bundle = await loadAudioProject(lastId);
          if (bundle && !cancelled) {
            const blobs = new Map(bundle.assets);
            for (const asset of bundle.project.assets) {
              const blob = blobs.get(asset.id)!;
              const decoded = await engine.importFile(new File([blob], asset.fileName, { type: asset.mediaType }), asset.id);
              engine.registerAsset({ ...decoded, asset });
            }
            if (!cancelled) {
              setHistory(createHistory(bundle.project)); setAssetBlobs(blobs);
              setSelectedTrackId(bundle.project.tracks[0]?.id ?? null);
              setStatusMessage(`Restored ${bundle.project.name}`);
            }
          }
        }
      } catch (error) { if (!cancelled) setErrorMessage(error instanceof Error ? error.message : "Could not restore the last audio session."); }
      finally { if (!cancelled) setHydrated(true); }
    })();
    return () => {
      cancelled = true;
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
      void engine.dispose();
    };
  }, [engine]);

  useEffect(() => {
    if (!hydrated) return;
    const revision = ++saveRevisionRef.current;
    setSaveState("saving");
    const timeout = window.setTimeout(() => { void saveCurrent(project, engine.getAssetBlobs().size ? engine.getAssetBlobs() : assetBlobs, revision); }, AUTOSAVE_DELAY_MS);
    return () => {
      window.clearTimeout(timeout);
      if (saveRevisionRef.current === revision) saveRevisionRef.current += 1;
    };
  }, [project, assetBlobs, hydrated, saveCurrent, engine]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (engine.playing()) {
        setPlayheadUs(engine.currentTimeUs()); setMeter(engine.meter());
        if (!engine.playing()) setPlaying(false);
      }
      if (recordingStartedAtRef.current) setRecordSeconds((Date.now() - recordingStartedAtRef.current) / 1000);
    }, 45);
    return () => window.clearInterval(timer);
  }, [engine]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "")) return;
      const command = event.metaKey || event.ctrlKey;
      if (event.code === "Space") { event.preventDefault(); void togglePlay(); }
      else if (command && event.key.toLowerCase() === "z") { event.preventDefault(); if (event.shiftKey) redo(); else undo(); }
      else if (command && event.key.toLowerCase() === "c") { event.preventDefault(); copySelection(); }
      else if (command && event.key.toLowerCase() === "x") { event.preventDefault(); cutSelection(); }
      else if (command && event.key.toLowerCase() === "v") { event.preventDefault(); pasteSelection(); }
      else if (event.key.toLowerCase() === "s" && selectedClip) { event.preventDefault(); splitSelected(); }
      else if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); deleteSelection(); }
      else if (event.key === "Home") { event.preventDefault(); engine.stop(); setPlaying(false); setPlayheadUs(0); }
      else if (event.key === "End") { event.preventDefault(); setPlayheadUs(getAudioProjectDurationUs(project)); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  useEffect(() => {
    if (!playing) return;
    const handle = window.setInterval(() => {
      if (!engine.playing()) setPlaying(false);
    }, 120);
    return () => window.clearInterval(handle);
  }, [engine, playing]);

  const handleImportFiles = async (files: FileList | File[]) => {
    const selected = Array.from(files).filter(file => file.size > 0);
    if (!selected.length) return;
    setBusy(true); setErrorMessage(""); setStatusMessage(`Decoding ${selected.length} audio file${selected.length === 1 ? "" : "s"}…`);
    let next = project;
    const blobs = new Map(assetBlobs);
    const importedIds: string[] = [];
    const errors: string[] = [];
    for (const file of selected) {
      const assetId = makeId("asset");
      try {
        const decoded = await engine.importFile(file, assetId);
        next = addAudioAsset(next, decoded.asset);
        const trackId = makeId("track");
        next = createAudioTrack(next, trackId, filenameStem(file.name));
        next = createAudioClip(next, { id: makeId("clip"), assetId, trackId, positionUs: 0 });
        blobs.set(assetId, decoded.blob); importedIds.push(assetId); setSelectedTrackId(trackId);
      } catch (error) { errors.push(error instanceof Error ? error.message : `${file.name} could not be imported.`); }
    }
    if (importedIds.length) {
      engine.releaseUnusedAssets(new Set(next.assets.map(asset => asset.id)));
      setProject(next, `Imported ${importedIds.length} audio file${importedIds.length === 1 ? "" : "s"}`);
      setAssetBlobs(blobs);
      setSelectedClipId(next.clips.at(-1)?.id ?? null);
      setStatusMessage(errors.length ? `Imported ${importedIds.length}; ${errors.length} file${errors.length === 1 ? "" : "s"} skipped` : `Imported ${importedIds.length} audio file${importedIds.length === 1 ? "" : "s"}`);
      setSaveState("saving");
    }
    if (errors.length) setErrorMessage(errors.join(" "));
    setBusy(false);
  };

  const addAssetToTimeline = (assetId: string) => {
    const asset = project.assets.find(item => item.id === assetId);
    if (!asset) return;
    let next = project;
    let trackId = selectedTrackId && project.tracks.some(track => track.id === selectedTrackId) ? selectedTrackId : "";
    if (!trackId) { trackId = makeId("track"); next = createAudioTrack(next, trackId, filenameStem(asset.fileName)); }
    const clipId = makeId("clip");
    next = createAudioClip(next, { id: clipId, assetId, trackId, positionUs: playheadUs });
    setProject(next, `Added ${asset.fileName} to timeline`); setSelectedClipId(clipId); setSelectedTrackId(trackId);
  };

  const openArchive = async (file?: File) => {
    if (!file) return;
    setBusy(true); setErrorMessage("");
    try {
      await saveAudioProject(project, engine.getAssetBlobs().size ? engine.getAssetBlobs() : assetBlobs);
      const bundle = await readAudioProjectArchive(file);
      const projectId = makeId("project");
      const importedProject = { ...bundle.project, id: projectId, name: `${bundle.project.name} (imported)`, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
      for (const asset of importedProject.assets) {
        const blob = bundle.assets.get(asset.id)!;
        const decoded = await engine.importFile(new File([blob], asset.fileName, { type: asset.mediaType }), asset.id);
        engine.registerAsset({ ...decoded, asset });
      }
      engine.releaseUnusedAssets(new Set(importedProject.assets.map(asset => asset.id)));
      setHistory(createHistory(importedProject)); setAssetBlobs(bundle.assets); setSelectedClipId(null); setSelectedTrackId(importedProject.tracks[0]?.id ?? null); setPlayheadUs(0);
      setStatusMessage("Project archive restored");
    } catch (error) { setErrorMessage(error instanceof Error ? error.message : "Project archive could not be opened."); }
    finally { setBusy(false); }
  };

  const exportArchive = async () => {
    setBusy(true); setErrorMessage("");
    try {
      const blob = await createAudioProjectArchive(project, engine.getAssetBlobs().size ? engine.getAssetBlobs() : assetBlobs, progress => setRenderProgress(progress));
      downloadBlob(blob, `${filenameStem(project.name)}.lycium-audio.zip`);
      setStatusMessage("Project backup downloaded");
    } catch (error) { setErrorMessage(error instanceof Error ? error.message : "Project backup could not be created."); }
    finally { setBusy(false); setRenderProgress(null); }
  };

  const newProject = async () => {
    try { await saveAudioProject(project, engine.getAssetBlobs().size ? engine.getAssetBlobs() : assetBlobs); }
    catch (error) { setErrorMessage(error instanceof Error ? error.message : "Save the current project before starting a new one."); return; }
    engine.stop(); setPlaying(false); engine.releaseUnusedAssets(new Set());
    const next = createEmptyAudioProject(makeId("project"));
    setHistory(createHistory(next)); setAssetBlobs(new Map()); setSelectedClipId(null); setSelectedTrackId(null); setPlayheadUs(0); setSelection({ startUs: 0, endUs: 0 });
    setStatusMessage("New project"); setErrorMessage("");
  };

  const duplicateProject = async () => {
    setBusy(true); setErrorMessage("");
    try {
      const blobs = engine.getAssetBlobs().size ? engine.getAssetBlobs() : assetBlobs;
      const duplicate = await duplicateAudioProject(project, blobs, makeId("project"));
      setHistory(createHistory(duplicate)); localStorage.setItem(LAST_PROJECT_KEY, duplicate.id);
      setStatusMessage(`Created ${duplicate.name}`); void refreshRecent();
    } catch (error) { setErrorMessage(error instanceof Error ? error.message : "Project could not be duplicated."); }
    finally { setBusy(false); }
  };

  const removeProject = async () => {
    if (!window.confirm(`Delete “${project.name}” and its locally saved original audio? This cannot be undone.`)) return;
    setBusy(true);
    try {
      await saveAudioProject(project, engine.getAssetBlobs().size ? engine.getAssetBlobs() : assetBlobs);
      await deleteAudioProject(project.id);
      const next = createEmptyAudioProject(makeId("project"));
      engine.releaseUnusedAssets(new Set()); setHistory(createHistory(next)); setAssetBlobs(new Map()); setSelectedClipId(null); setSelectedTrackId(null); setPlayheadUs(0);
      localStorage.removeItem(LAST_PROJECT_KEY); setStatusMessage("Project deleted"); setErrorMessage(""); void refreshRecent();
    } catch (error) { setErrorMessage(error instanceof Error ? error.message : "Project could not be deleted."); }
    finally { setBusy(false); }
  };

  const undo = () => { pauseForEdit(); setHistory(previous => undoHistory(previous)); setDraftProject(null); setStatusMessage("Undo"); };
  const redo = () => { pauseForEdit(); setHistory(previous => redoHistory(previous)); setDraftProject(null); setStatusMessage("Redo"); };

  const splitSelected = () => {
    if (!selectedClip) { setErrorMessage("Select a clip before splitting."); return; }
    executeCommands([{ type: "clip.split", id: selectedClip.id, atUs: playheadUs, newId: makeId("clip") }], "Split clip at playhead");
  };

  const copySelection = () => {
    if (selection.endUs - selection.startUs > 1_000) {
      try { clipboardRef.current = cropAudioProjectToRange(project, selection.startUs, selection.endUs).clips; setStatusMessage("Selected audio copied"); }
      catch (error) { setErrorMessage(error instanceof Error ? error.message : "Could not copy selection."); }
    } else if (selectedClip) { clipboardRef.current = [{ ...selectedClip, positionUs: 0 }]; setStatusMessage("Clip copied"); }
    else setErrorMessage("Select a time range or clip to copy.");
  };

  const cutSelection = () => {
    if (selection.endUs - selection.startUs > 1_000) {
      try {
        clipboardRef.current = cropAudioProjectToRange(project, selection.startUs, selection.endUs).clips;
        const ids = project.clips.map(() => makeId("clip"));
        executeCommands([{ type: "timeline.delete-range", startUs: selection.startUs, endUs: selection.endUs, ripple: true, newIds: ids }], "Cut selected audio");
      } catch (error) { setErrorMessage(error instanceof Error ? error.message : "Could not cut selection."); }
    } else if (selectedClip) { clipboardRef.current = [{ ...selectedClip, positionUs: 0 }]; executeCommands([{ type: "clip.delete", id: selectedClip.id }], "Cut clip"); setSelectedClipId(null); }
    else setErrorMessage("Select a time range or clip to cut.");
  };

  const pasteSelection = () => {
    if (!clipboardRef.current.length) { setErrorMessage("Copy a clip or time selection before pasting."); return; }
    const minPosition = Math.min(...clipboardRef.current.map(clip => clip.positionUs));
    const commands = clipboardRef.current.map(clip => ({ type: "clip.create" as const, clip: { ...clip, id: makeId("clip"), positionUs: playheadUs + clip.positionUs - minPosition, trackId: project.tracks.some(track => track.id === clip.trackId) ? clip.trackId : selectedTrackId ?? project.tracks[0]?.id ?? "" } }));
    if (commands.some(command => !command.clip.trackId)) { setErrorMessage("Create a track before pasting audio."); return; }
    executeCommands(commands, "Pasted audio");
  };

  const deleteSelection = () => {
    if (selection.endUs - selection.startUs > 1_000) {
      const ids = project.clips.map(() => makeId("clip"));
      executeCommands([{ type: "timeline.delete-range", startUs: selection.startUs, endUs: selection.endUs, ripple: false, newIds: ids }], "Deleted selected range");
    } else if (selectedClip) { executeCommands([{ type: "clip.delete", id: selectedClip.id }], "Deleted clip"); setSelectedClipId(null); }
    else setErrorMessage("Select audio or a clip to delete.");
  };

  const cropSelection = () => {
    if (selection.endUs <= selection.startUs) { setErrorMessage("Drag on the timeline to select the section to keep."); return; }
    try { setProject(cropAudioProjectToRange(project, selection.startUs, selection.endUs), "Cropped project to selection"); setPlayheadUs(0); setSelection({ startUs: 0, endUs: 0 }); }
    catch (error) { setErrorMessage(error instanceof Error ? error.message : "Could not crop the timeline."); }
  };

  const togglePlay = async () => {
    setErrorMessage("");
    if (engine.playing()) { setPlayheadUs(engine.pause()); setPlaying(false); return; }
    try { await engine.play(project, playheadUs, () => { setPlaying(false); setPlayheadUs(getAudioProjectDurationUs(project)); }); setPlaying(engine.playing()); }
    catch (error) { setErrorMessage(error instanceof Error ? error.message : "Audio playback could not start."); setPlaying(false); }
  };

  const seek = (timeUs: number) => {
    const bounded = Math.max(0, Math.min(getAudioProjectDurationUs(project), Math.round(timeUs)));
    const wasPlaying = engine.playing();
    engine.pause(); setPlaying(false); setPlayheadUs(bounded);
    if (wasPlaying) void engine.play(project, bounded, () => { setPlaying(false); setPlayheadUs(getAudioProjectDurationUs(project)); }).then(() => setPlaying(engine.playing())).catch(error => setErrorMessage(error instanceof Error ? error.message : "Playback could not resume."));
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") { setErrorMessage("This browser does not support microphone recording."); return; }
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
      recorder.start(250); recordingStartedAtRef.current = Date.now(); setRecordSeconds(0); setRecording(true); setStatusMessage("Recording from microphone"); setErrorMessage("");
    } catch (error) { setErrorMessage(error instanceof Error ? error.message : "Microphone access was denied or is unavailable."); }
  };

  const stopRecording = () => { if (recorderRef.current?.state === "recording") recorderRef.current.stop(); else { recordingStreamRef.current?.getTracks().forEach(track => track.stop()); setRecording(false); } };

  const exportWav = async () => {
    setBusy(true); setRenderProgress(0); setErrorMessage(""); setStatusMessage("Rendering WAV…");
    try {
      const range = exportSelection && selection.endUs > selection.startUs ? { startUs: selection.startUs, endUs: selection.endUs } : {};
      const result = await renderAudioProjectWav(project, engine.getDecodedAssets(), { sampleRate: outputRate, channels: outputChannels, ...range, onProgress: setRenderProgress });
      const fileName = `${filenameStem(selectedExportName.trim() || project.name)}.wav`;
      downloadBlob(result.blob, fileName);
      setStatusMessage(`WAV ready · ${formatTime(result.report.durationUs)} · ${result.report.clippedFrames ? `${result.report.clippedFrames} clipped frames` : "no clipping"}`);
    } catch (error) { setErrorMessage(error instanceof Error ? error.message : "WAV export failed."); }
    finally { setBusy(false); setRenderProgress(null); }
  };

  const beginTimelinePointer = (event: ReactPointerEvent<HTMLElement>, trackId?: string) => {
    if (busy || event.button !== 0) return;
    const element = timelineRef.current;
    const canvas = element?.querySelector(".audio-studio-timeline-canvas");
    if (!element || !(canvas instanceof HTMLElement)) return;
    const time = Math.max(0, Math.round((event.clientX - canvas.getBoundingClientRect().left - HEADER_WIDTH) / pxPerSecond * 1_000_000));
    const clipElement = (event.target as HTMLElement).closest<HTMLElement>("[data-clip-id]");
    if (clipElement) {
      const clip = project.clips.find(item => item.id === clipElement.dataset.clipId);
      if (!clip) return;
      const mode = (event.target as HTMLElement).closest<HTMLElement>("[data-edge]")?.dataset.edge;
      dragRef.current = { pointerId: event.pointerId, mode: mode === "left" ? "trim-left" : mode === "right" ? "trim-right" : "move", startX: event.clientX, initialTimeUs: time, clip, trackId };
      setSelectedClipId(clip.id); setSelectedTrackId(clip.trackId);
      element.setPointerCapture(event.pointerId);
      event.preventDefault();
      return;
    }
    dragRef.current = { pointerId: event.pointerId, mode: "select", startX: event.clientX, initialTimeUs: time, trackId };
    setSelection({ startUs: time, endUs: time });
    element.setPointerCapture(event.pointerId);
    event.preventDefault();
  };

  const moveTimelinePointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const deltaUs = Math.round((event.clientX - drag.startX) / pxPerSecond * 1_000_000);
    if (drag.mode === "select") {
      const current = Math.max(0, drag.initialTimeUs + deltaUs);
      setSelection({ startUs: Math.min(drag.initialTimeUs, current), endUs: Math.max(drag.initialTimeUs, current) });
      return;
    }
    if (!drag.clip) return;
    const initialEnd = drag.clip.positionUs + audioClipDurationUs(drag.clip);
    let start = drag.clip.positionUs;
    let end = initialEnd;
    if (drag.mode === "move") {
      let position = Math.max(0, drag.clip.positionUs + deltaUs);
      if (snapEnabled) position = Math.max(0, Math.round(position / 50_000) * 50_000);
      const targetTrackId = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-track-id]")?.dataset.trackId;
      try { setDraftProject(moveAudioClip(project, drag.clip.id, position, targetTrackId)); } catch { /* retain last valid preview */ }
      return;
    }
    if (drag.mode === "trim-left") start = Math.max(0, start + deltaUs);
    if (drag.mode === "trim-right") end = Math.max(start + 10_000, end + deltaUs);
    if (snapEnabled) { start = Math.max(0, Math.round(start / 50_000) * 50_000); end = Math.max(start + 10_000, Math.round(end / 50_000) * 50_000); }
    try { setDraftProject(resizeAudioClip(project, drag.clip.id, start, end)); } catch { /* retain last valid preview */ }
  };

  const endTimelinePointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (draftProject) setProject(draftProject, drag.mode === "move" ? "Moved clip" : "Trimmed clip boundary");
    else if (drag.mode === "select" && Math.abs(event.clientX - drag.startX) < 3) seek(drag.initialTimeUs);
    dragRef.current = null; setDraftProject(null);
  };

  const toggleEffect = (kind: AudioEffect["kind"], enabled: boolean) => {
    if (!selectedClip) return;
    const existing = selectedClip.effects.find(effect => effect.kind === kind);
    let effect: AudioEffect;
    if (kind === "gain") effect = existing?.kind === "gain" ? { ...existing, enabled } : { id: makeId("effect"), kind, gain: 1, enabled };
    else if (kind === "lowpass" || kind === "highpass") effect = existing?.kind === kind ? { ...existing, enabled } : { id: makeId("effect"), kind, frequencyHz: kind === "lowpass" ? 8_000 : 120, enabled };
    else if (kind === "normalize") effect = existing?.kind === kind ? { ...existing, enabled } : { id: makeId("effect"), kind, targetPeak: .9, enabled };
    else effect = existing?.kind === "reverse" ? { ...existing, enabled } : { id: makeId("effect"), kind: "reverse", enabled };
    const effects = existing ? selectedClip.effects.map(item => item.id === existing.id ? effect : item) : [...selectedClip.effects, effect];
    executeCommands([{ type: "clip.update", id: selectedClip.id, patch: { effects } }], `${enabled ? "Enabled" : "Disabled"} ${kind}`);
  };

  const modifyTrack = (trackId: string, patch: Record<string, unknown>, label: string) => executeCommands([{ type: "track.update", id: trackId, patch } as AudioStudioCommand], label);
  const changeClip = (patch: Partial<Omit<AudioClip, "id">>, label: string) => selectedClip && executeCommands([{ type: "clip.update", id: selectedClip.id, patch }], label);

  const selectRange = selection.endUs > selection.startUs;
  const tickInterval = pxPerSecond < 50 ? 5 : pxPerSecond < 115 ? 2 : 1;

  return <section className="audio-studio" aria-label="Audio Studio" aria-busy={!hydrated || busy} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); if (!hydrated || busy) return; const files = Array.from(event.dataTransfer.files).filter(file => file.type.startsWith("audio/") || /\.(wav|mp3|ogg|flac|m4a|aac|webm)$/i.test(file.name)); void handleImportFiles(files); }}>
    <input ref={fileInputRef} className="audio-studio-visually-hidden" type="file" multiple accept="audio/*,.wav,.mp3,.ogg,.flac,.m4a,.aac,.webm" disabled={!hydrated || busy} onChange={event => { if (event.target.files) void handleImportFiles(event.target.files); event.currentTarget.value = ""; }}/>
    <input ref={archiveInputRef} className="audio-studio-visually-hidden" type="file" accept=".zip,.lycium-audio.zip,application/zip" onChange={event => { void openArchive(event.target.files?.[0]); event.currentTarget.value = ""; }}/>
    <header className="audio-studio-projectbar">
      <AudioLines size={18} className="audio-studio-brand-icon" aria-hidden="true"/>
      <input className="audio-studio-project-name" aria-label="Project name" value={projectNameDraft} onChange={event => setProjectNameDraft(event.target.value)} onBlur={() => { const name = projectNameDraft.trim() || "Untitled audio project"; if (name !== project.name) setProject({ ...project, name }, "Renamed project"); }} onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }}/>
      <span className={`audio-studio-save-state is-${saveState}`} role="status">{saveState === "saving" ? <LoaderCircle size={13} className="audio-studio-spin"/> : saveState === "saved" ? <Check size={13}/> : <X size={13}/>} {saveState === "saving" ? "Saving" : saveState === "saved" ? "Saved locally" : "Save failed"}</span>
      <button className="audio-studio-toolbar-button" onClick={newProject} aria-label="New project"><Plus size={15}/> New</button>
      <label className="audio-studio-toolbar-button audio-studio-open-menu"><FolderOpen size={15}/><span>Open</span><ChevronDown size={12}/>
        <select aria-label="Open recent audio project" value="" onChange={event => { if (event.target.value) void loadBundle(event.target.value); }}><option value="">Recent projects…</option>{recentProjects.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      </label>
      <button className="audio-studio-toolbar-button" onClick={() => archiveInputRef.current?.click()}><Upload size={15}/> Restore</button>
      <button className="audio-studio-toolbar-button" onClick={() => void saveCurrent()}><Save size={15}/> Save</button>
      <button className="audio-studio-toolbar-button" onClick={() => void duplicateProject()} disabled={busy}><Copy size={14}/> Duplicate</button>
      <button className="audio-studio-toolbar-button" onClick={() => void removeProject()} disabled={busy}><Trash2 size={14}/> Delete</button>
      <button className="audio-studio-toolbar-button" onClick={() => void exportArchive()} disabled={busy}><Download size={15}/> Backup</button>
      <button className="audio-studio-toolbar-button" onClick={() => void exportWav()} disabled={busy || !project.clips.length}><Download size={15}/> Export WAV</button>
      <button className="audio-studio-icon-button" aria-label="Undo" title="Undo (⌘/Ctrl+Z)" onClick={undo} disabled={!history.past.length}><Undo2 size={16}/></button>
      <button className="audio-studio-icon-button" aria-label="Redo" title="Redo (⌘/Ctrl+Shift+Z)" onClick={redo} disabled={!history.future.length}><Redo2 size={16}/></button>
      <button className="audio-studio-toolbar-button audio-studio-primary" disabled={!hydrated || busy} onClick={() => fileInputRef.current?.click()}><Upload size={15}/> Import audio</button>
    </header>

    <div className="audio-studio-editbar" role="toolbar" aria-label="Audio editing">
      <button onClick={copySelection} title="Copy selection" disabled={!selectedClip && !selectRange}><Copy size={14}/> Copy</button>
      <button onClick={cutSelection} title="Cut selection" disabled={!selectedClip && !selectRange}><Scissors size={14}/> Cut</button>
      <button onClick={pasteSelection} title="Paste at playhead" disabled={!clipboardRef.current.length}><Upload size={14}/> Paste</button>
      <button onClick={splitSelected} title="Split selected clip at playhead" disabled={!selectedClip}><AudioLines size={14}/> Split</button>
      <button onClick={() => selectedClip && executeCommands([{ type: "clip.trim", id: selectedClip.id, startUs: selection.startUs, endUs: selection.endUs }], "Trimmed to selection")} disabled={!selectedClip || !selectRange}>Trim to selection</button>
      <button onClick={cropSelection} disabled={!selectRange}>Crop to selection</button>
      <button onClick={deleteSelection} disabled={!selectedClip && !selectRange}><Trash2 size={14}/> Delete</button>
      <span className="audio-studio-toolbar-spacer"/>
      <label className="audio-studio-snap-toggle"><input type="checkbox" checked={snapEnabled} onChange={event => setSnapEnabled(event.target.checked)}/> Snap 50 ms</label>
      <button className={showAssetPanel ? "is-active" : ""} onClick={() => setShowAssetPanel(value => !value)} title="Toggle audio assets"><FileAudio2 size={15}/></button>
      <button className={showInspector ? "is-active" : ""} onClick={() => setShowInspector(value => !value)} title="Toggle properties"><SlidersHorizontal size={15}/></button>
    </div>

    <div className="audio-studio-transport">
      <div className="audio-studio-transport-buttons">
        <button aria-label="Return to beginning" title="Return to beginning" onClick={() => { engine.stop(); setPlaying(false); setPlayheadUs(0); }}><SkipBack size={16}/></button>
        <button className="audio-studio-play-button" aria-label={playing ? "Pause" : "Play"} title="Play or pause (Space)" onClick={() => void togglePlay()}>{playing ? <Pause size={18} fill="currentColor"/> : <Play size={18} fill="currentColor"/>}</button>
        <button aria-label="Stop" title="Stop" onClick={() => { engine.stop(); setPlaying(false); setPlayheadUs(0); }}><Square size={15} fill="currentColor"/></button>
        <button aria-label="Go to end" title="Go to end" onClick={() => seek(getAudioProjectDurationUs(project))}><SkipForward size={16}/></button>
        <button className={recording ? "is-recording" : ""} aria-label={recording ? "Stop recording" : "Record from microphone"} title={recording ? "Stop recording" : "Record from microphone"} onClick={() => recording ? stopRecording() : void startRecording()}>{recording ? <CircleStop size={17}/> : <Mic size={16}/>}</button>
      </div>
      <div className="audio-studio-time-display" aria-live="off"><strong>{recording ? formatTime(recordSeconds * 1_000_000) : formatTime(playheadUs)}</strong><span> / {formatTime(getAudioProjectDurationUs(project))}</span></div>
      <label className="audio-studio-master-volume"><Volume2 size={15}/><BufferedRange label="Master volume" min={0} max={2} step={.01} value={project.masterVolume} onLiveChange={volume => engine.setMasterVolume(volume)} onCommit={volume => executeCommands([{ type: "project.master-volume", volume }], "Adjusted master volume")}/></label>
      <div className={`audio-studio-master-meter${meter.clipped ? " is-clipped" : ""}`} role="img" aria-label={`Master peak ${Math.round(meter.peak * 100)} percent${meter.clipped ? ", clipping" : ""}`}><span style={{ width: `${Math.min(100, meter.peak * 100)}%` }}/></div>
      <span className="audio-studio-rate-label">{project.sampleRate.toLocaleString()} Hz</span>
      <label className="audio-studio-zoom"><span>Zoom</span><input aria-label="Timeline zoom" type="range" min="30" max="220" step="5" value={pxPerSecond} onChange={event => setPxPerSecond(Number(event.target.value))}/></label>
    </div>

    <div className={`audio-studio-main${showAssetPanel ? " has-assets" : ""}${showInspector ? " has-inspector" : ""}`}>
      {showAssetPanel && <aside className="audio-studio-assets" aria-label="Audio assets">
        <div className="audio-studio-panel-heading"><strong>Audio assets</strong><button className="audio-studio-small-icon" aria-label="Import audio" onClick={() => fileInputRef.current?.click()}><Plus size={15}/></button></div>
        <p className="audio-studio-panel-help">Original files stay intact. Drag them into the timeline or add a new clip.</p>
        {project.assets.length ? <ul className="audio-studio-asset-list">{project.assets.map(asset => <li key={asset.id}><button onClick={() => addAssetToTimeline(asset.id)} title={`Add ${asset.fileName} at the playhead`}><FileAudio2 size={16}/><span><strong>{asset.fileName}</strong><small>{formatTime(asset.durationUs)} · {asset.sampleRate.toLocaleString()} Hz · {asset.channelCount} ch</small></span><Plus size={14}/></button></li>)}</ul> : <button className="audio-studio-import-prompt" onClick={() => fileInputRef.current?.click()}><Upload size={18}/><strong>Import audio</strong><span>WAV, MP3, OGG and browser-decodable formats</span></button>}
        <div className="audio-studio-asset-footer"><Headphones size={14}/>{(engine.getDecodedMemoryBytes() / 1024 / 1024).toFixed(0)} MB decoded</div>
      </aside>}

      <section className="audio-studio-timeline" aria-label="Multitrack audio timeline">
        <div className="audio-studio-timeline-topline"><strong>Timeline</strong><span>{tracks.length} {tracks.length === 1 ? "track" : "tracks"} · {clips.length} {clips.length === 1 ? "clip" : "clips"}</span><button onClick={() => { const id = makeId("track"); executeCommands([{ type: "track.create", id, name: `Track ${tracks.length + 1}` }], "Added track"); setSelectedTrackId(id); }}><Plus size={14}/> Track</button></div>
        {errorMessage && <div className="audio-studio-error" role="alert">{errorMessage}<button aria-label="Dismiss error" onClick={() => setErrorMessage("")}><X size={14}/></button></div>}
        <div className="audio-studio-timeline-scroll" ref={timelineRef} onPointerMove={moveTimelinePointer} onPointerUp={endTimelinePointer} onPointerCancel={endTimelinePointer} onPointerDown={event => beginTimelinePointer(event)}>
          <div className="audio-studio-timeline-canvas" style={{ width: timelineWidth }}>
            <div className="audio-studio-ruler" style={{ width: timelineWidth }}>
              <div className="audio-studio-ruler-corner" style={{ width: HEADER_WIDTH }}>Time</div>
              {Array.from({ length: Math.ceil(durationUs / (tickInterval * 1_000_000)) + 1 }, (_, index) => index * tickInterval).map(seconds => <button key={seconds} className="audio-studio-ruler-tick" style={{ left: HEADER_WIDTH + seconds * pxPerSecond }} onClick={() => seek(seconds * 1_000_000)}>{formatTime(seconds * 1_000_000)}</button>)}
            </div>
            {!tracks.length && <button className="audio-studio-empty-timeline" onClick={() => fileInputRef.current?.click()}><Upload size={21}/><strong>Import audio to start editing</strong><span>Drop one or more audio files here. Each file is decoded locally and placed on its own track.</span></button>}
            {tracks.map(track => <div className="audio-studio-track-row" key={track.id} style={{ width: timelineWidth, height: track.height }} data-track-id={track.id} onPointerDown={event => beginTimelinePointer(event, track.id)}>
              <div className={`audio-studio-track-header${selectedTrackId === track.id ? " is-selected" : ""}`} style={{ width: HEADER_WIDTH }} onClick={() => setSelectedTrackId(track.id)}>
                <div className="audio-studio-track-name"><AudioLines size={14}/><input aria-label={`${track.name} name`} value={trackNameDrafts[track.id] ?? track.name} onChange={event => setTrackNameDrafts(previous => ({ ...previous, [track.id]: event.target.value }))} onBlur={() => { const name = trackNameDrafts[track.id]?.trim(); if (name && name !== track.name) modifyTrack(track.id, { name }, "Renamed track"); setTrackNameDrafts(previous => { const next = { ...previous }; delete next[track.id]; return next; }); }} onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }}/><button aria-label={`Remove ${track.name}`} title="Remove track and its clips" onClick={() => { const next = { ...project, tracks: project.tracks.filter(item => item.id !== track.id), clips: project.clips.filter(clip => clip.trackId !== track.id) }; setProject(next, "Removed track"); }}><X size={13}/></button></div>
                <div className="audio-studio-track-controls"><button className={track.muted ? "is-active" : ""} aria-label={`Mute ${track.name}`} aria-pressed={track.muted} onClick={() => modifyTrack(track.id, { muted: !track.muted }, track.muted ? "Unmuted track" : "Muted track")}>M</button><button className={track.solo ? "is-active" : ""} aria-label={`Solo ${track.name}`} aria-pressed={track.solo} onClick={() => modifyTrack(track.id, { solo: !track.solo }, track.solo ? "Unsoloed track" : "Soloed track")}>S</button><label title="Track volume"><Volume2 size={12}/><BufferedRange label={`${track.name} volume`} min={0} max={2} step={.02} value={track.volume} onCommit={volume => modifyTrack(track.id, { volume }, "Adjusted track volume")}/></label><label title="Track pan"><span>Pan</span><BufferedRange label={`${track.name} pan`} min={-1} max={1} step={.05} value={track.pan} onCommit={pan => modifyTrack(track.id, { pan }, "Adjusted track pan")}/></label></div>
              </div>
              <div className="audio-studio-lane" style={{ left: HEADER_WIDTH, width: timelineWidth - HEADER_WIDTH, backgroundSize: `${pxPerSecond}px 100%` }}>
                {clips.filter(clip => clip.trackId === track.id).map(clip => {
                  const asset = currentProject.assets.find(item => item.id === clip.assetId);
                  const left = clip.positionUs / 1_000_000 * pxPerSecond;
                  const width = Math.max(7, audioClipDurationUs(clip) / 1_000_000 * pxPerSecond);
                  const selected = selectedClipId === clip.id;
                  return <div key={clip.id} className={`audio-studio-clip${selected ? " is-selected" : ""}${track.muted ? " is-muted" : ""}`} data-clip-id={clip.id} style={{ left, width }} onPointerDown={event => { event.stopPropagation(); beginTimelinePointer(event, track.id); }} title={`${clip.name} · ${formatTime(clip.positionUs)} · ${formatTime(audioClipDurationUs(clip))}`}>
                    <button className="audio-studio-clip-edge is-left" data-edge="left" aria-label={`Trim start of ${clip.name}`} onPointerDown={event => { event.stopPropagation(); beginTimelinePointer(event, track.id); }}/>
                    <span className="audio-studio-clip-title">{clip.name}</span>
                    {asset && <ChannelWaveform clip={clip} envelope={asset.waveform} color={selected ? "#98d2ff" : "#70b6ed"}/>}
                    <button className="audio-studio-clip-edge is-right" data-edge="right" aria-label={`Trim end of ${clip.name}`} onPointerDown={event => { event.stopPropagation(); beginTimelinePointer(event, track.id); }}/>
                  </div>;
                })}
              </div>
            </div>)}
            {selectRange && (
              <div
                className="audio-studio-selection"
                style={{ left: HEADER_WIDTH + selection.startUs / 1_000_000 * pxPerSecond, width: (selection.endUs - selection.startUs) / 1_000_000 * pxPerSecond }}
                aria-label={`Selected ${formatTime(selection.endUs - selection.startUs)}`}
              />
            )}
            <div className="audio-studio-playhead" style={{ left: HEADER_WIDTH + playheadUs / 1_000_000 * pxPerSecond }}><span/><button aria-label="Playhead" title={`Playhead ${formatTime(playheadUs)}`} onPointerDown={event => event.stopPropagation()}/></div>
          </div>
        </div>
        <div className="audio-studio-statusbar"><span><Activity size={13}/>{statusMessage}</span><span>{selection.endUs > selection.startUs ? `Selection ${formatTime(selection.endUs - selection.startUs)}` : "No time selection"}</span><span>{project.assets.length} assets · {engine.getDecodedMemoryBytes() > 0 ? `${(engine.getDecodedMemoryBytes() / 1024 / 1024).toFixed(0)} MB memory` : "Local processing"}</span></div>
      </section>

      {showInspector && <aside className="audio-studio-inspector" aria-label="Clip properties and export">
        <div className="audio-studio-panel-heading"><strong>{selectedClip ? "Clip properties" : "Export"}</strong><SlidersHorizontal size={15}/></div>
        {selectedClip && selectedAsset ? <div className="audio-studio-inspector-content">
          <label className="audio-studio-field">Clip name<input value={clipNameDraft} onChange={event => setClipNameDraft(event.target.value)} onBlur={() => { const name = clipNameDraft.trim(); if (name && name !== selectedClip.name) changeClip({ name }, "Renamed clip"); }}/></label>
          <div className="audio-studio-property-grid"><label className="audio-studio-field">Position (s)<input type="number" min="0" step="0.01" value={(selectedClip.positionUs / 1_000_000).toFixed(2)} onChange={event => changeClip({ positionUs: Math.max(0, Math.round(Number(event.target.value) * 1_000_000)) }, "Moved clip")}/></label><label className="audio-studio-field">Duration (s)<input value={(audioClipDurationUs(selectedClip) / 1_000_000).toFixed(2)} readOnly/></label></div>
          <div className="audio-studio-inspector-buttons"><button onClick={() => executeCommands([{ type: "clip.restore-trim", id: selectedClip.id }], "Restored trimmed source")}>Restore source</button><button onClick={() => executeCommands([{ type: "clip.duplicate", id: selectedClip.id, newId: makeId("clip") }], "Duplicated clip")}>Duplicate</button></div>
          <label className="audio-studio-field audio-studio-range-field">Clip gain <BufferedRange label="Clip gain" min={0} max={2} step={.01} value={selectedClip.gain} onCommit={gain => changeClip({ gain }, "Adjusted clip gain")}/><span>{selectedClip.gain.toFixed(2)}×</span></label>
          <div className="audio-studio-property-grid"><label className="audio-studio-field">Fade in (s)<input type="number" min="0" step="0.05" value={(selectedClip.fadeInUs / 1_000_000).toFixed(2)} onChange={event => changeClip({ fadeInUs: Math.max(0, Math.round(Number(event.target.value) * 1_000_000)) }, "Adjusted fade-in")}/></label><label className="audio-studio-field">Fade out (s)<input type="number" min="0" step="0.05" value={(selectedClip.fadeOutUs / 1_000_000).toFixed(2)} onChange={event => changeClip({ fadeOutUs: Math.max(0, Math.round(Number(event.target.value) * 1_000_000)) }, "Adjusted fade-out")}/></label></div>
          <div className="audio-studio-effects"><h3>Effects</h3>{(["normalize", "reverse", "lowpass", "highpass"] as const).map(kind => <label key={kind}><input type="checkbox" checked={selectedClip.effects.some(effect => effect.kind === kind && effect.enabled)} onChange={event => toggleEffect(kind, event.target.checked)}/><span>{kind === "lowpass" ? "Low-pass filter" : kind === "highpass" ? "High-pass filter" : kind[0]!.toUpperCase() + kind.slice(1)}</span></label>)}</div>
          <div className="audio-studio-source-info"><FileAudio2 size={14}/><span>{selectedAsset.fileName}<small>{selectedAsset.sampleRate.toLocaleString()} Hz · {selectedAsset.channelCount} channel{selectedAsset.channelCount === 1 ? "" : "s"}</small></span></div>
        </div> : <div className="audio-studio-export-content">
          <p>Render the edited timeline into a new PCM WAV file. Original source files remain unchanged.</p>
          <label className="audio-studio-field">File name<input value={selectedExportName} onChange={event => setSelectedExportName(event.target.value)}/></label>
          <div className="audio-studio-property-grid"><label className="audio-studio-field">Sample rate<select value={outputRate} onChange={event => setOutputRate(Number(event.target.value))}><option value={22050}>22.05 kHz</option><option value={44100}>44.1 kHz</option><option value={48000}>48 kHz</option><option value={96000}>96 kHz</option></select></label><label className="audio-studio-field">Channels<select value={outputChannels} onChange={event => setOutputChannels(Number(event.target.value) as 1 | 2)}><option value={1}>Mono</option><option value={2}>Stereo</option></select></label></div>
          <label className="audio-studio-check-field"><input type="checkbox" checked={exportSelection} disabled={!selectRange} onChange={event => setExportSelection(event.target.checked)}/> Export time selection</label>
          <button className="audio-studio-export-button" onClick={() => void exportWav()} disabled={busy || !project.clips.length}><Download size={16}/>{renderProgress === null ? "Export WAV" : `Rendering ${Math.round(renderProgress * 100)}%`}</button>
          {renderProgress !== null && <div className="audio-studio-progress"><span style={{ width: `${renderProgress * 100}%` }}/></div>}
          <small className="audio-studio-export-note">PCM 16-bit WAV · Offline rendering · browser-local</small>
        </div>}
      </aside>}
    </div>
    {busy && <div className="audio-studio-busy-indicator" role="status"><LoaderCircle size={16} className="audio-studio-spin"/> Working…</div>}
    <span className="audio-studio-sr-only" aria-live="polite">{recording ? `Recording ${formatTime(recordSeconds * 1_000_000)}` : ""}</span>
  </section>;
}
