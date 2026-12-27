"use client";

import { useEffect, useRef, useState } from "react";
import {
  Activity, AudioLines, Check, ChevronDown, CircleStop, Copy, Download, FileAudio2, FolderOpen,
  Headphones, LoaderCircle, Mic, Pause, Play, Plus, Redo2, Save, Scissors, SkipBack, SkipForward,
  SlidersHorizontal, Square, Trash2, Undo2, Upload, Volume2, X,
} from "lucide-react";
import { audioClipDurationUs, getAudioProjectDurationUs, type AudioClip, type AudioProject } from "../../runtime/audioStudioModel";
import { AudioSpectrumPanel } from "./AudioSpectrumPanel";
import type { AudioStudioViewProps } from "./audioStudioController";
import { HEADER_WIDTH, formatTime, makeId } from "./audioStudioHelpers";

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

function BufferedRange({ value, min, max, step, label, onCommit, onLiveChange }: { value: number; min: number; max: number; step: number; label: string; onCommit: (value: number) => void; onLiveChange?: (value: number) => void }) {
  const [draft, setDraft] = useState<{ base: number; value: number } | null>(null);
  const current = draft?.base === value ? draft.value : value;
  const commit = () => { if (current !== value) onCommit(current); };
  return <input aria-label={label} type="range" min={min} max={max} step={step} value={current} onChange={event => { const next = Number(event.target.value); setDraft({ base: value, value: next }); onLiveChange?.(next); }} onPointerUp={commit} onKeyUp={commit} onBlur={commit}/>;
}


export function AudioStudioView(props: AudioStudioViewProps) {
  const {
    engine, history, project, recentProjects, selectedClipId, selectedTrackId, setSelectedTrackId,
    playheadUs, setPlayheadUs, selection, pxPerSecond, setPxPerSecond, snapEnabled,
    setSnapEnabled, playing, setPlaying, hydrated, busy, recording, recordSeconds, saveState,
    statusMessage, errorMessage, setErrorMessage, meter, renderProgress, outputRate, setOutputRate,
    outputChannels, setOutputChannels, exportSelection, setExportSelection, showAssetPanel,
    setShowAssetPanel, showInspector, setShowInspector, selectedExportName, setSelectedExportName,
    projectNameDraft, setProjectNameDraft, clipNameDraft, setClipNameDraft, trackNameDrafts,
    setTrackNameDrafts, fileInputRef, archiveInputRef, timelineRef, clipboard, currentProject, clips, tracks,
    selectedClip, selectedAsset, durationUs, timelineWidth, setProject, executeCommands, saveCurrent, loadBundle,
    handleImportFiles, addAssetToTimeline, openArchive, exportArchive, newProject, duplicateProject,
    removeProject, undo, redo, splitSelected, copySelection, cutSelection, pasteSelection,
    deleteSelection, cropSelection, togglePlay, seek, startRecording, stopRecording, exportWav,
    beginTimelinePointer, moveTimelinePointer, endTimelinePointer, toggleEffect, modifyTrack,
    changeClip, selectRange, tickInterval,
  } = props;
  return <section className="audio-studio" aria-label="Audio Studio" aria-busy={!hydrated || busy} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); if (!hydrated || busy) return; const files = Array.from(event.dataTransfer.files).filter(file => file.type.startsWith("audio/") || /\.(wav|mp3|ogg|flac|m4a|aac|webm)$/i.test(file.name)); void handleImportFiles(files); }}>
    <input ref={fileInputRef} className="audio-studio-visually-hidden" type="file" multiple accept="audio/*,.wav,.mp3,.ogg,.flac,.m4a,.aac,.webm" disabled={!hydrated || busy} onChange={event => { if (event.target.files) void handleImportFiles(event.target.files); event.currentTarget.value = ""; }}/>
    <input ref={archiveInputRef} className="audio-studio-visually-hidden" type="file" accept=".zip,.lycium-audio.zip,application/zip" onChange={event => { void openArchive(event.target.files?.[0]); event.currentTarget.value = ""; }}/>
    <header className="audio-studio-projectbar">
      <AudioLines size={18} className="audio-studio-brand-icon" aria-hidden="true"/>
      <input className="audio-studio-project-name" aria-label="Project name" value={projectNameDraft} onChange={event => setProjectNameDraft(event.target.value)} onBlur={() => { const name = projectNameDraft.trim() || "Untitled audio project"; if (name !== project.name) setProject({ ...project, name }, "Renamed project"); }} onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }}/>
      <span className={`audio-studio-save-state is-${saveState}`} role="status">{saveState === "saving" ? <LoaderCircle size={13} className="audio-studio-spin"/> : saveState === "saved" ? <Check size={13}/> : <X size={13}/>} {saveState === "saving" ? "Saving" : saveState === "saved" ? "Saved locally" : "Save failed"}</span>
      <button className="audio-studio-toolbar-button" onClick={newProject} disabled={!hydrated || busy || recording} aria-label="New project"><Plus size={15}/> New</button>
      <label className="audio-studio-toolbar-button audio-studio-open-menu"><FolderOpen size={15}/><span>Open</span><ChevronDown size={12}/>
        <select aria-label="Open recent audio project" disabled={!hydrated || busy || recording} value="" onChange={event => { if (event.target.value) void loadBundle(event.target.value); }}><option value="">Recent projects…</option>{recentProjects.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      </label>
      <button className="audio-studio-toolbar-button" onClick={() => archiveInputRef.current?.click()} disabled={!hydrated || busy || recording}><Upload size={15}/> Restore</button>
      <button className="audio-studio-toolbar-button" onClick={() => void saveCurrent()}><Save size={15}/> Save</button>
      <button className="audio-studio-toolbar-button" onClick={() => void duplicateProject()} disabled={!hydrated || busy || recording}><Copy size={14}/> Duplicate</button>
      <button className="audio-studio-toolbar-button" onClick={() => void removeProject()} disabled={!hydrated || busy || recording}><Trash2 size={14}/> Delete</button>
      <button className="audio-studio-toolbar-button" onClick={() => void exportArchive()} disabled={busy}><Download size={15}/> Backup</button>
      <button className="audio-studio-toolbar-button" onClick={() => void exportWav()} disabled={busy || !project.clips.length}><Download size={15}/> Export WAV</button>
      <button className="audio-studio-icon-button" aria-label="Undo" title="Undo (⌘/Ctrl+Z)" onClick={undo} disabled={!history.past.length}><Undo2 size={16}/></button>
      <button className="audio-studio-icon-button" aria-label="Redo" title="Redo (⌘/Ctrl+Shift+Z)" onClick={redo} disabled={!history.future.length}><Redo2 size={16}/></button>
      <button className="audio-studio-toolbar-button audio-studio-primary" disabled={!hydrated || busy} onClick={() => fileInputRef.current?.click()}><Upload size={15}/> Import audio</button>
    </header>

    <div className="audio-studio-editbar" role="toolbar" aria-label="Audio editing">
      <button onClick={copySelection} title="Copy selection" disabled={!selectedClip && !selectRange}><Copy size={14}/> Copy</button>
      <button onClick={cutSelection} title="Cut selection" disabled={!selectedClip && !selectRange}><Scissors size={14}/> Cut</button>
      <button onClick={pasteSelection} title="Paste at playhead" disabled={!clipboard.length}><Upload size={14}/> Paste</button>
      <button onClick={splitSelected} title="Split selected clip at playhead" disabled={!selectedClip || playheadUs <= selectedClip.positionUs || playheadUs >= selectedClip.positionUs + audioClipDurationUs(selectedClip)}><AudioLines size={14}/> Split</button>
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
          <div className="audio-studio-effects"><h3>Effects</h3>{(["normalize", "reverse", "lowpass", "highpass", "noise-reduction"] as const).map(kind => <label key={kind}><input type="checkbox" disabled={kind === "noise-reduction" && selectedAsset.durationUs > 60_000_000} checked={selectedClip.effects.some(effect => effect.kind === kind && effect.enabled)} onChange={event => toggleEffect(kind, event.target.checked)}/><span>{kind === "noise-reduction" ? "Reduce stationary noise" : kind === "lowpass" ? "Low-pass filter" : kind === "highpass" ? "High-pass filter" : kind[0]!.toUpperCase() + kind.slice(1)}</span></label>)}</div>
          {selectedClip.effects.some(effect => effect.kind === "noise-reduction" && effect.enabled) && <label className="audio-studio-field">Noise reduction strength
            <BufferedRange label="Noise reduction strength" min={0} max={1} step={.05} value={selectedClip.effects.find(effect => effect.kind === "noise-reduction")?.strength ?? .65} onCommit={strength => changeClip({ effects: selectedClip.effects.map(effect => effect.kind === "noise-reduction" ? { ...effect, strength } : effect) }, "Adjusted noise reduction")}/>
            <small>Uses the first 200 ms as a noise profile. Supports source files up to 60 seconds.</small>
          </label>}
          <AudioSpectrumPanel key={selectedClip.id + selectedClip.assetId} engine={engine} clip={selectedClip} playheadUs={playheadUs}/>
          <div className="audio-studio-effects"><h3>Noise cleanup</h3>
            <button type="button" onClick={() => toggleEffect("highpass", true)}>Reduce low-frequency rumble</button>
            <small>Non-destructive high-pass filtering. Preview by playing the timeline.</small>
            {selectedClip.effects.some(e => e.kind === "highpass" && e.enabled) && <label>Cutoff (Hz)
              <input type="number" min="20" max="2000" value={selectedClip.effects.reduce((hz, e) => e.kind === "highpass" ? e.frequencyHz : hz, 120)}
                onChange={event => {
                  const frequencyHz = Math.max(20, Math.min(2000, Number(event.target.value) || 20));
                  changeClip({ effects: selectedClip.effects.map(e => e.kind === "highpass" ? { ...e, frequencyHz } : e) }, "Adjusted rumble filter");
                }}/>
            </label>}
          </div>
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
