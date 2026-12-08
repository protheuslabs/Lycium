import type { SpeechDiagnostics } from "../../runtime/speechService";

function milliseconds(value: number | null) {
  return value === null ? "—" : value >= 1000 ? (value / 1000).toFixed(2) + " s" : Math.round(value) + " ms";
}

type Props = { diagnostics: SpeechDiagnostics; audioPreparationMs: number | null; realTimeFactor: number | null; baseBufferSeconds: number };

export default function LectureNarrationDiagnostics({ diagnostics, audioPreparationMs, realTimeFactor, baseBufferSeconds }: Props) {
  return <details className="lecture-narration-diagnostics">
    <summary>Narration diagnostics</summary>
    <dl>
      <dt>Backend / precision</dt><dd>{diagnostics.backend} · {diagnostics.precision}</dd>
      <dt>Model load / download / init</dt><dd>{milliseconds(diagnostics.modelLoadMs)} / {milliseconds(diagnostics.downloadMs)} / {milliseconds(diagnostics.initializationMs)}</dd>
      <dt>Queue / inference / packing</dt><dd>{milliseconds(diagnostics.lastQueueWaitMs)} / {milliseconds(diagnostics.lastGenerationMs)} / {milliseconds(diagnostics.lastAudioPackMs)}</dd>
      <dt>Generated audio / RTF</dt><dd>{diagnostics.lastAudioDurationSeconds?.toFixed(2) ?? "—"} s / {realTimeFactor?.toFixed(3) ?? "—"}</dd>
      <dt>Segments / total audio / inference</dt><dd>{diagnostics.generatedSegments} / {diagnostics.totalAudioSeconds.toFixed(1)} s / {milliseconds(diagnostics.totalGenerationMs)}</dd>
      <dt>Backend changes / prefetch used</dt><dd>{diagnostics.backendChanges} / {diagnostics.prefetchedSegmentsUsed} (cross-slide {diagnostics.crossSlidePrefetchUsed})</dd>
      <dt>Seek-cancelled segments</dt><dd>{diagnostics.seekAbortedSegments}</dd>
      <dt>Sentence boundary waits</dt><dd>{diagnostics.sentenceBoundaryWaitCount} · avg {diagnostics.sentenceBoundaryWaitCount ? (diagnostics.sentenceBoundaryWaitMs / diagnostics.sentenceBoundaryWaitCount).toFixed(0) : "0"} ms · max {diagnostics.sentenceBoundaryWaitMaxMs.toFixed(0)} ms</dd>
      <dt>Slide boundary waits</dt><dd>{diagnostics.slideBoundaryWaitCount} · avg {diagnostics.slideBoundaryWaitCount ? (diagnostics.slideBoundaryWaitMs / diagnostics.slideBoundaryWaitCount).toFixed(0) : "0"} ms · max {diagnostics.slideBoundaryWaitMaxMs.toFixed(0)} ms</dd>
      <dt>Audio preparation</dt><dd>{milliseconds(audioPreparationMs)}</dd>
      <dt>Queue / ready audio</dt><dd>{diagnostics.queueDepth} queued / {diagnostics.bufferedAudioSeconds.toFixed(1)} s</dd>
      <dt>Cache hits / cancelled / timeouts</dt><dd>{diagnostics.cacheHits} / {diagnostics.cancellations} / {diagnostics.timeouts}</dd>
      <dt>Fallback reason</dt><dd>{diagnostics.fallbackReason ?? "None"}</dd>
    </dl>
    <p>Target ready audio: {baseBufferSeconds}s base; initial segment is generated before playback. Renderer memory measurement is unavailable in this browser build.</p>
  </details>;
}
