import { useEffect, useState, type RefObject } from "react";
import { createBrowserStorageRepository } from "@lycium/data-access";
import { formatPlaybackTime, isDirectVideoUrl, secondsValue, youtubeVideoId } from "./videoSource";

const storage = createBrowserStorageRepository();

type YouTubePlayer = {
  getCurrentTime: () => number;
  getDuration: () => number;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  pauseVideo: () => void;
  destroy: () => void;
};

type YouTubeNamespace = {
  Player: new (element: HTMLIFrameElement, options: {
    events: {
      onReady: () => void;
      onStateChange: (event: { data: number }) => void;
    };
  }) => YouTubePlayer;
};

declare global {
  interface Window {
    YT?: YouTubeNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let youtubeApiPromise: Promise<YouTubeNamespace> | null = null;

function loadYouTubeApi(): Promise<YouTubeNamespace> {
  if (typeof window !== "undefined" && window.YT?.Player) return Promise.resolve(window.YT as YouTubeNamespace);
  if (youtubeApiPromise) return youtubeApiPromise;
  const pending: Promise<YouTubeNamespace> = new Promise<YouTubeNamespace>((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error("YouTube player API did not become ready.")), 15_000);
    const previousReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previousReady?.();
      if (window.YT) { window.clearTimeout(timeout); resolve(window.YT as YouTubeNamespace); }
    };
    const existing = document.querySelector<HTMLScriptElement>('script[src="https://www.youtube.com/iframe_api"]');
    if (existing) existing.addEventListener("error", () => { window.clearTimeout(timeout); reject(new Error("YouTube player API could not be loaded.")); }, { once: true });
    else {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => { window.clearTimeout(timeout); reject(new Error("YouTube player API could not be loaded.")); };
      document.head.appendChild(script);
    }
  });
  const request = pending.catch(error => { youtubeApiPromise = null; throw error; });
  youtubeApiPromise = request;
  return request;
}

type ResumeOptions = {
  courseKey?: string;
  sectionId?: string;
  videoKey?: string;
  url: string;
  clip?: { startSeconds?: number | string; endSeconds?: number | string };
  initialSeekTarget?: number;
  nativeRef: RefObject<HTMLVideoElement | null>;
  iframeRef: RefObject<HTMLIFrameElement | null>;
  onProgress?: (progress: number) => void;
  onPosition?: (positionSeconds: number, durationSeconds: number | null) => void;
  onComplete?: () => void;
};

export default function useVideoResume({ courseKey, sectionId, videoKey, url, clip, initialSeekTarget, nativeRef, iframeRef, onProgress, onPosition, onComplete }: ResumeOptions) {
  const [resumeMessage, setResumeMessage] = useState("");
  const canPersist = Boolean(courseKey && sectionId && videoKey);
  const start = secondsValue(clip?.startSeconds) ?? 0;
  const end = secondsValue(clip?.endSeconds);

  useEffect(() => {
    setResumeMessage("");
    const saved = canPersist && courseKey && sectionId && videoKey ? storage.readVideoProgress(courseKey, sectionId, videoKey) : null;
    const savedPosition = saved?.positionSeconds ?? 0;
    let cancelled = false;
    let player: YouTubePlayer | null = null;
    let interval: ReturnType<typeof setInterval> | null = null;
    let readinessTimeout: number | null = null;
    let lastSaved = -2;
    let lastPersistedPosition = savedPosition;
    let completionSent = false;
    const requestedPosition = typeof initialSeekTarget === "number" && Number.isFinite(initialSeekTarget) && initialSeekTarget >= start && (end === null || initialSeekTarget <= end) ? initialSeekTarget : null;
    let resumePending = (requestedPosition ?? savedPosition) > start;

    const persist = (position: number, duration?: number | null) => {
      if (!canPersist || !courseKey || !sectionId || !videoKey) return;
      if (!Number.isFinite(position) || position < 0 || Math.abs(position - lastSaved) < 1) return;
      lastSaved = position;
      lastPersistedPosition = position;
      storage.writeVideoProgress(courseKey, sectionId, videoKey, {
        positionSeconds: position,
        durationSeconds: duration ?? null,
        updatedAt: new Date().toISOString(),
      });
    };
    const report = (position: number, duration: number | null, allowCompletion = false) => {
      onPosition?.(position, duration);
      const clipEnd = end ?? duration;
      if (clipEnd === null || clipEnd <= start) return;
      const progress = Math.max(0, Math.min(1, (position - start) / (clipEnd - start)));
      onProgress?.(progress);
      if (allowCompletion && progress >= 1 && !completionSent) { completionSent = true; onComplete?.(); }
    };

    if (isDirectVideoUrl(url)) {
      const video = nativeRef.current;
      if (!video) return;
      let pendingSeekTarget: number | null = null;
      const restore = () => {
        const position = requestedPosition !== null ? requestedPosition : savedPosition > start && (end === null || savedPosition < end) ? savedPosition : start;
        if (position > 0 && Number.isFinite(video.duration) && position < video.duration) video.currentTime = position;
        if (position > start) setResumeMessage(`Resume from ${formatPlaybackTime(position)}`);
      };
      const onSeeking = () => { pendingSeekTarget = video.currentTime; };
      const onEnded = () => { const position = end ?? video.currentTime; persist(position, video.duration); report(position, Number.isFinite(video.duration) ? video.duration : null, true); };
      const onTime = (event: Event = new Event("pause")) => {
        // A fresh or reloading media element reports currentTime=0 before its
        // metadata is available. Do not let cleanup overwrite saved progress
        // with that transient initial value.
        if (video.readyState < 1) return;
        if (pendingSeekTarget !== null && Math.abs(video.currentTime - pendingSeekTarget) > 0.5) pendingSeekTarget = null;
        // Preserve the saved value while the browser restores the media
        // timeline; some formats emit a zero-time update before seeking.
        if (resumePending && video.currentTime <= start) return;
        if (video.currentTime > start) resumePending = false;
        if (end !== null && video.currentTime >= end) {
          video.pause();
          persist(end, video.duration);
          report(end, video.duration, event.type === "timeupdate" && !video.seeking && pendingSeekTarget === null);
          return;
        }
        persist(video.currentTime, video.duration);
        report(video.currentTime, Number.isFinite(video.duration) ? video.duration : null, false);
      };
      video.addEventListener("loadedmetadata", restore);
      video.addEventListener("seeking", onSeeking);
      video.addEventListener("timeupdate", onTime);
      video.addEventListener("pause", onTime);
      video.addEventListener("seeked", onTime);
      video.addEventListener("ended", onEnded);
      if (video.readyState >= 1) restore();
      return () => {
        // During navigation, browsers can reset a media element to 0 before
        // React cleanup runs. Keep an existing resume position in that case;
        // ordinary timeupdate/pause events still persist an intentional seek.
        if (video.readyState >= 1 && (video.currentTime > start || lastPersistedPosition <= start)) onTime();
        video.removeEventListener("loadedmetadata", restore);
        video.removeEventListener("seeking", onSeeking);
        video.removeEventListener("timeupdate", onTime);
        video.removeEventListener("pause", onTime);
        video.removeEventListener("seeked", onTime);
        video.removeEventListener("ended", onEnded);
      };
    }

    if (!youtubeVideoId(url) || !iframeRef.current) return;
    void loadYouTubeApi().then((YT) => {
      if (cancelled || !iframeRef.current) return;
      player = new YT.Player(iframeRef.current, {
        events: {
          onReady: () => {
            if (cancelled) return;
            if (readinessTimeout !== null) window.clearTimeout(readinessTimeout);
            setResumeMessage("");
            const position = requestedPosition !== null ? requestedPosition : savedPosition > start && (end === null || savedPosition < end) ? savedPosition : start;
            if (position > start) {
              player?.seekTo(position, true);
              setResumeMessage(`Resume from ${formatPlaybackTime(position)}`);
            }
            interval = setInterval(() => {
              if (!player) return;
              const current = player.getCurrentTime(), duration = player.getDuration();
              if (end !== null && current >= end) { persist(end, duration); report(end, duration, false); }
              else { persist(current, duration); report(current, duration, false); }
            }, 1000);
          },
          onStateChange: (event) => {
            if (!player) return;
            const position = event.data === 0 ? end ?? player.getDuration() : player.getCurrentTime();
            if (end !== null && position >= end) player.pauseVideo();
            persist(position, player.getDuration());
            report(position, player.getDuration(), event.data === 0);
          },
        },
      });
      readinessTimeout = window.setTimeout(() => {
        if (!cancelled) setResumeMessage("YouTube controls are unavailable. Use the provider player controls to continue.");
      }, 15_000);
    }).catch(() => {
      if (!cancelled) setResumeMessage("YouTube controls are unavailable. Use the provider player controls to continue.");
    });
    return () => {
      cancelled = true;
      if (readinessTimeout !== null) window.clearTimeout(readinessTimeout);
      if (interval) clearInterval(interval);
      if (player) {
        persist(player.getCurrentTime(), player.getDuration());
        player.destroy();
      }
    };
  }, [canPersist, courseKey, sectionId, videoKey, url, start, end, initialSeekTarget, nativeRef, iframeRef, onProgress, onPosition, onComplete]);

  return resumeMessage;
}
