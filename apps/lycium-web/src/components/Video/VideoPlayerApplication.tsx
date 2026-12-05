"use client";

import { useCallback, useState } from "react";
import { ExternalLink } from "lucide-react";
import VideoBlock from "./VideoBlock";
import type { EmbedConfig } from "../Embedding/embedProtocol";
import "./videoPlayerApplication.css";

export default function VideoPlayerApplication({ reference, onProgress, onComplete }: { reference?: EmbedConfig["videoReference"]; onProgress?: (state: unknown) => void; onComplete?: (result?: unknown) => void }) {
  const [progress, setProgress] = useState(0);
  const video = reference;
  const mode = video?.mode ?? (video?.endSeconds !== undefined ? "excerpt" : video?.startSeconds !== undefined ? "position" : "full");
  const start = mode === "full" ? undefined : video?.startSeconds;
  const end = mode === "excerpt" ? video?.endSeconds : undefined;
  const handleProgress = useCallback((value: number) => {
    const bounded = Math.max(0, Math.min(1, value)); setProgress(bounded);
    onProgress?.({ kind: "video_viewing", progress: bounded, startSeconds: start ?? 0, endSeconds: end ?? null });
  }, [end, onProgress, start]);
  const handleComplete = useCallback(() => onComplete?.({ kind: "video_viewed", startSeconds: start ?? 0, endSeconds: end ?? null }), [end, onComplete, start]);
  if (!video?.url || !/^https?:\/\//i.test(video.url)) return <main className="lycium-video-player-error" role="alert">This video reference is unavailable.</main>;
  const clip = start !== undefined || end !== undefined ? { startSeconds: start, endSeconds: end } : undefined;
  return <main className="lycium-video-player" aria-label={video.title || "Video player"}>
    <header><div><span>{mode === "excerpt" ? "Assigned clip" : mode === "position" ? "Start position" : "Video"}</span><h1>{video.title || "Video content"}</h1></div><a href={video.url} target="_blank" rel="noreferrer">Open full video <ExternalLink size={14}/></a></header>
    <div className="lycium-video-progress" role="progressbar" aria-label="Video viewing progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}><span style={{ width: `${progress * 100}%` }}/></div>
    <VideoBlock url={video.url} title={video.title} clip={clip} onProgress={handleProgress} onComplete={handleComplete}/>
    <p className="lycium-video-viewing-note">Viewing progress records playback only; it does not measure comprehension.</p>
  </main>;
}
