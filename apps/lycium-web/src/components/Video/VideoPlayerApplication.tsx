"use client";

import { useCallback, useState } from "react";
import { ExternalLink } from "lucide-react";
import VideoBlock from "./VideoBlock";
import type { EmbedConfig } from "../Embedding/embedProtocol";
import { isSupportedVideoUrl } from "./videoSource";
import "./videoPlayerApplication.css";

export default function VideoPlayerApplication({ reference, seekTarget, playbackCommand, controlledPlayback = false, onProgress, onPosition, onComplete }: { reference?: EmbedConfig["videoReference"]; seekTarget?: number; playbackCommand?: { operation: "play" | "pause" | "captions-on" | "captions-off" | "set-volume" | "set-rate"; token: string; value?: number }; controlledPlayback?: boolean; onProgress?: (state: unknown) => void; onPosition?: (state: { positionSeconds: number; durationSeconds: number | null }) => void; onComplete?: (result?: unknown) => void }) {
  const [progress, setProgress] = useState(0);
  const [chapterSeek, setChapterSeek] = useState<number | undefined>();
  const video = reference;
  const mode = video?.mode ?? (video?.endSeconds !== undefined ? "excerpt" : video?.startSeconds !== undefined ? "position" : "full");
  const start = mode === "full" ? undefined : video?.startSeconds;
  const end = mode === "excerpt" ? video?.endSeconds : undefined;
  const handleProgress = useCallback((value: number) => {
    const bounded = Math.max(0, Math.min(1, value)); setProgress(bounded);
    onProgress?.({ kind: "video_viewing", progress: bounded, startSeconds: start ?? 0, endSeconds: end ?? null });
  }, [end, onProgress, start]);
  const handlePosition = useCallback((positionSeconds: number, durationSeconds: number | null) => onPosition?.({ positionSeconds, durationSeconds }), [onPosition]);
  const handleComplete = useCallback(() => onComplete?.({ kind: "video_viewed", startSeconds: start ?? 0, endSeconds: end ?? null }), [end, onComplete, start]);
  if (!video?.url || !isSupportedVideoUrl(video.url)) return <main className="lycium-video-player-error" role="alert">This video reference is unavailable. Use a direct HTTPS video file or a supported YouTube URL.</main>;
  const clip = start !== undefined || end !== undefined ? { startSeconds: start, endSeconds: end } : undefined;
  return <main className="lycium-video-player" aria-label={video.title || "Video player"}>
    <header><div><span>{mode === "excerpt" ? "Assigned clip" : mode === "position" ? "Start position" : "Video"}</span><h1>{video.title || "Video content"}</h1></div><a href={video.url} target="_blank" rel="noreferrer">Open full video <ExternalLink size={14}/></a></header>
    <div className="lycium-video-progress" role="progressbar" aria-label="Video viewing progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}><span style={{ width: `${progress * 100}%` }}/></div>
    {video.chapters?.length ? <nav className="lycium-video-chapters" aria-label="Video chapters">{video.chapters.map(chapter => <button key={`${chapter.startSeconds}-${chapter.title}`} type="button" onClick={() => setChapterSeek(chapter.startSeconds)}>{chapter.title}</button>)}</nav> : null}
    <VideoBlock url={video.url} title={video.title} clip={clip} transcript={video.transcript} transcriptUrl={video.transcriptUrl} captionTracks={video.captionTracks} seekTarget={chapterSeek ?? seekTarget} playbackCommand={playbackCommand} controlledPlayback={controlledPlayback} onProgress={handleProgress} onPosition={handlePosition} onComplete={handleComplete}/>
    <p className="lycium-video-viewing-note">Viewing progress records playback only; it does not measure comprehension.</p>
  </main>;
}
