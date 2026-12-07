import { useEffect, useRef, useState } from "react";
import { useClientMounted } from "../../hooks/useClientMounted";
import useVideoResume from "./useVideoResume";
import { isDirectVideoUrl, videoUrlWithClip, youtubeVideoId } from "./videoSource";

type VideoClip = { startSeconds?: number | string; endSeconds?: number | string };
type CaptionTrack = { src: string; label: string; language: string; default?: boolean };

type VideoBlockProps = {
  url: string;
  title?: string;
  clip?: VideoClip;
  courseKey?: string;
  sectionId?: string;
  videoKey?: string;
  transcript?: string;
  transcriptUrl?: string;
  captionTracks?: CaptionTrack[];
  onProgress?: (progress: number) => void;
  onPosition?: (positionSeconds: number, durationSeconds: number | null) => void;
  onComplete?: () => void;
  seekTarget?: number;
  playbackCommand?: { operation: "play" | "pause" | "captions-on" | "captions-off" | "set-volume" | "set-rate"; token: string; value?: number };
  controlledPlayback?: boolean;
};

export default function VideoBlock({ url, title = "Video content", clip, courseKey, sectionId, videoKey, transcript, transcriptUrl, captionTracks = [], onProgress, onPosition, onComplete, seekTarget, playbackCommand, controlledPlayback = false }: VideoBlockProps) {
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const loaded = loadedUrl === url;
  const mounted = useClientMounted();
  const nativeRef = useRef<HTMLVideoElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const resumeMessage = useVideoResume({ courseKey, sectionId, videoKey, url, clip, initialSeekTarget: seekTarget, nativeRef, iframeRef, onProgress, onPosition, onComplete });
  const clippedUrl = videoUrlWithClip(url, clip);
  const isNative = isDirectVideoUrl(url);
  const playerUrl = (() => {
    if (!youtubeVideoId(url)) return clippedUrl;
    try {
      const parsed = new URL(clippedUrl);
      parsed.searchParams.set("enablejsapi", "1");
      parsed.searchParams.set("playsinline", "1");
      if (controlledPlayback) parsed.searchParams.set("controls", "0");
      if (mounted) parsed.searchParams.set("origin", window.location.origin);
      return parsed.toString();
    } catch {
      return clippedUrl;
    }
  })();

  useEffect(() => {
    if (!loaded || seekTarget === undefined || !Number.isFinite(seekTarget) || seekTarget < 0) return;
    if (isNative && nativeRef.current) {
      try { nativeRef.current.currentTime = seekTarget; } catch { /* Metadata or the selected media range may not be seekable yet. */ }
      return;
    }
    const iframe = iframeRef.current;
    if (!iframe?.contentWindow) return;
    try { iframe.contentWindow.postMessage(JSON.stringify({ event: "command", func: "seekTo", args: [seekTarget, true] }), new URL(playerUrl).origin); } catch { /* Provider is not seekable until its API is ready. */ }
  }, [isNative, loaded, playerUrl, seekTarget]);

  useEffect(() => {
    if (!loaded || !playbackCommand) return;
    if (playbackCommand.operation === "captions-on" || playbackCommand.operation === "captions-off") {
      if (isNative) for (const track of Array.from(nativeRef.current?.textTracks ?? [])) track.mode = playbackCommand.operation === "captions-on" ? "showing" : "hidden";
      else if (iframeRef.current?.contentWindow) try { iframeRef.current.contentWindow.postMessage(JSON.stringify({ event: "command", func: playbackCommand.operation === "captions-on" ? "showCaption" : "hideCaption", args: [] }), new URL(playerUrl).origin); } catch { /* Provider may not be ready yet. */ }
      return;
    }
    if (playbackCommand.operation === "set-volume" || playbackCommand.operation === "set-rate") {
      if (playbackCommand.value === undefined) return;
      if (isNative && nativeRef.current) {
        if (playbackCommand.operation === "set-volume") nativeRef.current.volume = playbackCommand.value;
        else nativeRef.current.playbackRate = playbackCommand.value;
        return;
      }
      const iframe = iframeRef.current;
      if (iframe?.contentWindow) try {
        const func = playbackCommand.operation === "set-volume" ? "setVolume" : "setPlaybackRate";
        const value = playbackCommand.operation === "set-volume" ? Math.round(playbackCommand.value * 100) : playbackCommand.value;
        iframe.contentWindow.postMessage(JSON.stringify({ event: "command", func, args: [value] }), new URL(playerUrl).origin);
      } catch { /* Provider may not be ready yet. */ }
      return;
    }
    if (isNative && nativeRef.current) {
      if (playbackCommand.operation === "play") void nativeRef.current.play().catch(() => {});
      else nativeRef.current.pause();
      return;
    }
    const iframe = iframeRef.current;
    if (iframe?.contentWindow) try { iframe.contentWindow.postMessage(JSON.stringify({ event: "command", func: playbackCommand.operation === "play" ? "playVideo" : "pauseVideo", args: [] }), new URL(playerUrl).origin); } catch { /* Provider may not be ready yet. */ }
  }, [isNative, loaded, playbackCommand, playerUrl]);

  return (
    <div className="video-shell" data-host-seek-target={seekTarget ?? "none"} data-media-ready={loaded}>
      <div className="video-wrapper">
        {!loaded && <div className="video-loading"><div className="video-spinner" /><span>Loading video…</span></div>}
        {isNative ? (
          <video
            ref={nativeRef}
            className={`video-native ${loaded ? "video-iframe-visible" : ""}`}
            src={url}
            controls={!controlledPlayback}
            crossOrigin={captionTracks.length ? "anonymous" : undefined}
            preload="metadata"
            aria-label={title}
            onLoadedMetadata={() => setLoadedUrl(url)}
          >
            {captionTracks.filter((track) => track.src && track.label && track.language).map((track) => (
              <track key={`${track.language}-${track.src}`} kind="captions" src={track.src} label={track.label} srcLang={track.language} default={track.default} />
            ))}
          </video>
        ) : (
          <iframe
            ref={iframeRef}
            className={`video-iframe ${loaded ? "video-iframe-visible" : ""}`}
            width="560"
            height="315"
            src={mounted ? playerUrl : clippedUrl}
            title={title}
            frameBorder={0}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            onLoad={() => setLoadedUrl(url)}
          />
        )}
      </div>
      {resumeMessage && <p className="video-resume-message" role="status">{resumeMessage}</p>}
      {(transcript || transcriptUrl) && (
        <details className="video-transcript">
          <summary>Transcript</summary>
          {transcript && <div className="video-transcript-content">{transcript}</div>}
          {transcriptUrl && /^https?:\/\//i.test(transcriptUrl) && <a href={transcriptUrl} target="_blank" rel="noreferrer">Open transcript</a>}
        </details>
      )}
    </div>
  );
}
