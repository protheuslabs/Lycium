"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { commitHistory, createHistory, redoHistory, undoHistory } from "../Sandbox/documentHistory";
import {
  addAudioAsset, audioClipDurationUs, audioStudioAgentApi, createAudioClip, createAudioTrack,
  createEmptyAudioProject, cropAudioProjectToRange, getAudioProjectDurationUs, moveAudioClip, resizeAudioClip,
  type AudioClip, type AudioEffect, type AudioProject, type AudioStudioCommand,
} from "../../runtime/audioStudioModel";
import { AudioStudioAudioEngine, type AudioMeterReading } from "../../runtime/audioStudioAudioEngine";
import {
  createAudioProjectArchive, deleteAudioProject, duplicateAudioProject, listAudioProjects, loadAudioProject,
  readAudioProjectArchive, saveAudioProject, type AudioProjectSummary,
} from "../../runtime/audioStudioStorage";
import {
  AUTOSAVE_DELAY_MS, HEADER_WIDTH, LAST_PROJECT_KEY, downloadBlob, filenameStem, makeId,
} from "./audioStudioHelpers";
import { disposeAudioStudioRecording, useAudioStudioTransport } from "./audioStudioTransport";

type DragState = {
  pointerId: number;
  mode: "select" | "move" | "trim-left" | "trim-right";
  startX: number;
  initialTimeUs: number;
  clip?: AudioClip;
  trackId?: string;
};


export function useAudioStudioController() {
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
  const [clipboard, setClipboard] = useState<AudioClip[]>([]);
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
      engine.stop(); setPlaying(false);
      engine.releaseUnusedAssets(new Set(bundle.project.assets.map(asset => asset.id)));
      setHistory(createHistory(bundle.project));
      setAssetBlobs(blobs);
      localStorage.setItem(LAST_PROJECT_KEY, bundle.project.id);
      setSelectedClipId(null); setSelectedTrackId(bundle.project.tracks[0]?.id ?? null); setPlayheadUs(0); setSelection({ startUs: 0, endUs: 0 }); setExportSelection(false); setClipboard([]);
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
      disposeAudioStudioRecording(recorderRef, recordingStreamRef, recordingStartedAtRef);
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

  const transport = useAudioStudioTransport({
    engine, project, playheadUs, setPlayheadUs, playing, setPlaying,
    setRecording, setRecordSeconds, setMeter, recordingStartedAtRef, recorderRef,
    recordingStreamRef, recordingChunksRef, selection, exportSelection, outputRate,
    outputChannels, selectedExportName, setBusy, setRenderProgress, setErrorMessage,
    setStatusMessage, handleImportFiles,
  });
  const { togglePlay, seek, startRecording, stopRecording, exportWav } = transport;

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
      engine.stop(); setPlaying(false);
      engine.releaseUnusedAssets(new Set(importedProject.assets.map(asset => asset.id)));
      setHistory(createHistory(importedProject)); setAssetBlobs(bundle.assets); setSelectedClipId(null); setSelectedTrackId(importedProject.tracks[0]?.id ?? null); setPlayheadUs(0); setSelection({ startUs: 0, endUs: 0 }); setExportSelection(false); setClipboard([]);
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
    setHistory(createHistory(next)); setAssetBlobs(new Map()); setSelectedClipId(null); setSelectedTrackId(null); setPlayheadUs(0); setSelection({ startUs: 0, endUs: 0 }); setExportSelection(false); setClipboard([]);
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
      engine.stop(); setPlaying(false); engine.releaseUnusedAssets(new Set()); setHistory(createHistory(next)); setAssetBlobs(new Map()); setSelectedClipId(null); setSelectedTrackId(null); setPlayheadUs(0); setSelection({ startUs: 0, endUs: 0 }); setExportSelection(false); setClipboard([]);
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
      try { setClipboard(cropAudioProjectToRange(project, selection.startUs, selection.endUs).clips); setStatusMessage("Selected audio copied"); }
      catch (error) { setErrorMessage(error instanceof Error ? error.message : "Could not copy selection."); }
    } else if (selectedClip) { setClipboard([{ ...selectedClip, positionUs: 0 }]); setStatusMessage("Clip copied"); }
    else setErrorMessage("Select a time range or clip to copy.");
  };

  const cutSelection = () => {
    if (selection.endUs - selection.startUs > 1_000) {
      try {
        setClipboard(cropAudioProjectToRange(project, selection.startUs, selection.endUs).clips);
        const ids = project.clips.map(() => makeId("clip"));
        executeCommands([{ type: "timeline.delete-range", startUs: selection.startUs, endUs: selection.endUs, ripple: true, newIds: ids }], "Cut selected audio");
      } catch (error) { setErrorMessage(error instanceof Error ? error.message : "Could not cut selection."); }
    } else if (selectedClip) { setClipboard([{ ...selectedClip, positionUs: 0 }]); executeCommands([{ type: "clip.delete", id: selectedClip.id }], "Cut clip"); setSelectedClipId(null); }
    else setErrorMessage("Select a time range or clip to cut.");
  };

  const pasteSelection = () => {
    if (!clipboard.length) { setErrorMessage("Copy a clip or time selection before pasting."); return; }
    const minPosition = Math.min(...clipboard.map(clip => clip.positionUs));
    const commands = clipboard.map(clip => ({ type: "clip.create" as const, clip: { ...clip, id: makeId("clip"), positionUs: playheadUs + clip.positionUs - minPosition, trackId: project.tracks.some(track => track.id === clip.trackId) ? clip.trackId : selectedTrackId ?? project.tracks[0]?.id ?? "" } }));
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
    else if (kind === "noise-reduction") effect = existing?.kind === kind ? { ...existing, enabled } : { id: makeId("effect"), kind, strength: .65, enabled };
    else if (kind === "normalize") effect = existing?.kind === kind ? { ...existing, enabled } : { id: makeId("effect"), kind, targetPeak: .9, enabled };
    else effect = existing?.kind === "reverse" ? { ...existing, enabled } : { id: makeId("effect"), kind: "reverse", enabled };
    const effects = existing ? selectedClip.effects.map(item => item.id === existing.id ? effect : item) : [...selectedClip.effects, effect];
    executeCommands([{ type: "clip.update", id: selectedClip.id, patch: { effects } }], `${enabled ? "Enabled" : "Disabled"} ${kind}`);
  };

  const modifyTrack = (trackId: string, patch: Record<string, unknown>, label: string) => executeCommands([{ type: "track.update", id: trackId, patch } as AudioStudioCommand], label);
  const changeClip = (patch: Partial<Omit<AudioClip, "id">>, label: string) => selectedClip && executeCommands([{ type: "clip.update", id: selectedClip.id, patch }], label);

  const selectRange = selection.endUs > selection.startUs;
  const tickInterval = pxPerSecond < 50 ? 5 : pxPerSecond < 115 ? 2 : 1;

  return {
    engine, history, project, assetBlobs, recentProjects,
    selectedClipId, setSelectedClipId, selectedTrackId, setSelectedTrackId,
    playheadUs, setPlayheadUs, selection, setSelection, pxPerSecond, setPxPerSecond,
    snapEnabled, setSnapEnabled, playing, setPlaying, hydrated, busy, recording,
    recordSeconds, saveState, statusMessage, errorMessage, setErrorMessage, meter,
    renderProgress, outputRate, setOutputRate, outputChannels, setOutputChannels,
    exportSelection, setExportSelection, draftProject, showAssetPanel, setShowAssetPanel,
    showInspector, setShowInspector, selectedExportName, setSelectedExportName,
    projectNameDraft, setProjectNameDraft, clipNameDraft, setClipNameDraft,
    trackNameDrafts, setTrackNameDrafts, fileInputRef, archiveInputRef, timelineRef, clipboard,
    currentProject, clips, tracks, selectedClip, selectedAsset, durationUs, timelineWidth,
    refreshRecent, pauseForEdit, setProject, executeCommands, saveCurrent, loadBundle,
    handleImportFiles, addAssetToTimeline, openArchive, exportArchive, newProject,
    duplicateProject, removeProject, undo, redo, splitSelected, copySelection,
    cutSelection, pasteSelection, deleteSelection, cropSelection, togglePlay, seek,
    startRecording, stopRecording, exportWav, beginTimelinePointer,
    moveTimelinePointer, endTimelinePointer, toggleEffect, modifyTrack, changeClip,
    selectRange, tickInterval,
  };
}

export type AudioStudioViewProps = ReturnType<typeof useAudioStudioController>;
