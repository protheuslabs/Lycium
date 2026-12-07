"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Maximize2, RotateCcw } from "lucide-react";
import { EMBED_APPLICATIONS, EMBED_PROTOCOL_VERSION, encodeEmbedMessage, isEmbedToHostMessage, type EmbedApplicationId, type EmbedConfig, type EmbedPermissions, type EmbedTheme, type HostToEmbedMessage } from "./embedProtocol";
import { fitProportionally } from "./proportionalLayout";
import "./embedding.css";
import { WorkspaceSkeleton } from "../Loading/Skeletons";

const configuredBasePath = process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium";
const embedBasePath = configuredBasePath === "/" ? "" : configuredBasePath.replace(/\/$/, "");
const embedBuildVersion = process.env.NEXT_PUBLIC_LYCIUM_BUILD_SHA ?? "development";

type Props = {
  applicationId: EmbedApplicationId;
  config?: EmbedConfig;
  permissions?: EmbedPermissions;
  theme?: EmbedTheme;
  height?: number;
  maxWidth?: number;
  title?: string;
  className?: string;
  onStateChange?: (state: unknown) => void;
  onComplete?: (result?: unknown) => void;
  requestStateToken?: string | number;
  responsivePresentation?: boolean;
  responsiveContent?: boolean;
  showControls?: boolean;
  instantTransitions?: boolean;
  seekTarget?: number;
  videoPlaybackCommand?: { operation: "play" | "pause" | "captions-on" | "captions-off"; token: string };
  reactionCommand?: { operation: "play" | "pause" | "reset" | "complete"; token: string };
  onMediaPosition?: (positionSeconds: number, durationSeconds: number | null) => void;
};

export default function NativeApplicationEmbed({ applicationId, config = {}, permissions = { allowInteraction: true, allowAssistance: true }, theme = "auto", height, maxWidth, title, className = "", onStateChange, onComplete, onMediaPosition, requestStateToken, responsivePresentation = false, responsiveContent = false, showControls = true, instantTransitions = false, seekTarget, videoPlaybackCommand, reactionCommand }: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const initialized = useRef(false);
  const [resetKey, setResetKey] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [available, setAvailable] = useState({ width: 0, height: 0 });
  const [reportedHeight, setReportedHeight] = useState<number | null>(null);
  const [frameReady, setFrameReady] = useState(false);
  const descriptor = EMBED_APPLICATIONS[applicationId];
  const responsiveLayout = responsivePresentation || responsiveContent;
  const fit = fitProportionally(available.width, available.height, descriptor.viewport.width, descriptor.viewport.height);
  // A responsive iframe is absolutely positioned, so it contributes no height
  // to its wrapper before its first resize message. Reserve its proportional
  // viewport up front so the iframe cannot overlap controls that follow it.
  const responsiveFallbackHeight = Math.max(320, Math.round((available.width || maxWidth || descriptor.viewport.width) * descriptor.viewport.height / descriptor.viewport.width));
  // Keep the URL identical during server render and hydration. The browser-path
  // helper depends on window.location and emitted an unprefixed iframe src in SSR.
  const framePath = useMemo(() => {
    const params = new URLSearchParams({ build: embedBuildVersion });
    if (responsiveLayout) params.set("layout", "responsive");
    return `${embedBasePath}/embed/${applicationId}?${params.toString()}`;
  }, [applicationId, responsiveLayout]);
  const permissionKey = `${permissions.allowInteraction}:${permissions.allowAssistance}`;
  const serializedConfig = JSON.stringify(config);
  const normalizedConfig = useMemo(() => {
    if (serializedConfig.length > 2_000_000) throw new Error("Embedded application configuration is too large.");
    return JSON.parse(serializedConfig) as EmbedConfig;
  }, [serializedConfig]);
  const normalizedPermissions = useMemo(() => ({ allowInteraction: permissions.allowInteraction, allowAssistance: permissions.allowAssistance }), [permissionKey]);

  const send = useCallback((message: HostToEmbedMessage) => {
    const frame = iframeRef.current;
    if (!frame?.contentWindow) return;
    try { encodeEmbedMessage(message); frame.contentWindow.postMessage(message, window.location.origin); } catch { /* Invalid or oversized embed configuration is ignored. */ }
  }, []);

  const forwardPassiveScroll = useCallback((deltaY: number) => {
    let node = rootRef.current?.parentElement ?? null;
    while (node && node !== document.body && node !== document.documentElement) {
      const style = getComputedStyle(node);
      if ((style.overflowY === "auto" || style.overflowY === "scroll" || style.overflowY === "overlay") && node.scrollHeight > node.clientHeight + 1) {
        node.scrollBy({ top: deltaY, behavior: "auto" });
        return;
      }
      node = node.parentElement;
    }
    if (document.documentElement.scrollHeight > window.innerHeight + 1) {
      window.scrollBy({ top: deltaY, behavior: "auto" });
      return;
    }
    if (window.parent !== window) window.parent.postMessage({ protocol: EMBED_PROTOCOL_VERSION, type: "scroll", applicationId: "slideshow", deltaY }, window.location.origin);
  }, []);

  const initialize = useCallback(() => {
    initialized.current = true;
    send({ protocol: EMBED_PROTOCOL_VERSION, type: "initialize", applicationId, config: normalizedConfig, permissions: normalizedPermissions, theme });
    if (applicationId === "video-player" && seekTarget !== undefined && Number.isFinite(seekTarget)) send({ protocol: EMBED_PROTOCOL_VERSION, type: "seek-video", applicationId, seconds: seekTarget });
    if (applicationId === "video-player" && videoPlaybackCommand) send({ protocol: EMBED_PROTOCOL_VERSION, type: "video-playback", applicationId, ...videoPlaybackCommand });
    if (applicationId === "reaction-studio" && reactionCommand) send({ protocol: EMBED_PROTOCOL_VERSION, type: "reaction-command", applicationId, ...reactionCommand });
  }, [applicationId, normalizedConfig, normalizedPermissions, theme, seekTarget, reactionCommand, videoPlaybackCommand, send]);

  const previousVideoCommand = useRef(videoPlaybackCommand?.token);
  useEffect(() => {
    if (applicationId === "video-player" && initialized.current && videoPlaybackCommand && videoPlaybackCommand.token !== previousVideoCommand.current) {
      send({ protocol: EMBED_PROTOCOL_VERSION, type: "video-playback", applicationId, ...videoPlaybackCommand });
    }
    previousVideoCommand.current = videoPlaybackCommand?.token;
  }, [applicationId, send, videoPlaybackCommand]);
  const initializeRef = useRef(initialize);
  initializeRef.current = initialize;

  const previousConfig = useRef(normalizedConfig);

  const previousSeekTarget = useRef(seekTarget);
  useEffect(() => {
    if (applicationId === "video-player" && initialized.current && seekTarget !== undefined && seekTarget !== previousSeekTarget.current && Number.isFinite(seekTarget)) {
      send({ protocol: EMBED_PROTOCOL_VERSION, type: "seek-video", applicationId, seconds: seekTarget });
    }
    previousSeekTarget.current = seekTarget;
  }, [applicationId, seekTarget, send]);

  const previousReactionCommand = useRef(reactionCommand?.token);
  useEffect(() => {
    if (applicationId === "reaction-studio" && initialized.current && reactionCommand && reactionCommand.token !== previousReactionCommand.current) {
      send({ protocol: EMBED_PROTOCOL_VERSION, type: "reaction-command", applicationId, ...reactionCommand });
    }
    previousReactionCommand.current = reactionCommand?.token;
  }, [applicationId, reactionCommand, send]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new ResizeObserver(entries => {
      const entry = entries[0];
      if (!entry) return;
      const next = { width: entry.contentRect.width, height: entry.contentRect.height };
      setAvailable(current => current.width === next.width && current.height === next.height ? current : next);
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const frame = iframeRef.current;
    if (!frame) return;
    const onLoad = () => { initialized.current = false; };
    const onMessage = (event: MessageEvent<unknown>) => {
      if (event.source !== frame.contentWindow || event.origin !== new URL(frame.src, window.location.href).origin || !isEmbedToHostMessage(event.data) || event.data.applicationId !== applicationId) return;
      if (event.data.type === "ready" && !initialized.current) initialize();
      if (event.data.type === "scroll") forwardPassiveScroll(event.data.deltaY);
      if (event.data.type === "resize" && responsiveLayout) setReportedHeight(Math.round(event.data.height));
      if (event.data.type === "state") onStateChange?.(event.data.state);
      if (event.data.type === "completed") onComplete?.(event.data.result);
      if (event.data.type === "media-position") onMediaPosition?.(event.data.positionSeconds, event.data.durationSeconds);
    };
    frame.addEventListener("load", onLoad);
    window.addEventListener("message", onMessage);
    return () => { frame.removeEventListener("load", onLoad); window.removeEventListener("message", onMessage); };
  }, [applicationId, forwardPassiveScroll, initialize, onComplete, onMediaPosition, onStateChange, responsiveLayout, resetKey]);

  useEffect(() => {
    if (!initialized.current || previousConfig.current === normalizedConfig) { previousConfig.current = normalizedConfig; return; }
    if (applicationId === "atom-studio" || applicationId === "blackboard" || applicationId === "molecule-studio") {
      send({ protocol: EMBED_PROTOCOL_VERSION, type: "transition-to", applicationId, config: normalizedConfig, transitionId: `${Date.now()}-${resetKey}`, instant: instantTransitions });
    } else initialize();
    previousConfig.current = normalizedConfig;
  }, [applicationId, initialize, instantTransitions, normalizedConfig, resetKey, send]);

  useEffect(() => { if (initialized.current) initializeRef.current(); }, [permissionKey, theme]);

  useEffect(() => {
    if (requestStateToken !== undefined && initialized.current) send({ protocol: EMBED_PROTOCOL_VERSION, type: "get-state", applicationId });
  }, [applicationId, requestStateToken, send]);

  useEffect(() => {
    const onFullscreenChange = () => setExpanded(document.fullscreenElement === iframeRef.current?.parentElement);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  const reset = () => {
    if (initialized.current) send({ protocol: EMBED_PROTOCOL_VERSION, type: "reset", applicationId });
    else { initialized.current = false; setResetKey(value => value + 1); }
  };
  const expand = async () => {
    const target = iframeRef.current?.parentElement;
    if (!target) return;
    try {
      if (document.fullscreenElement === target) await document.exitFullscreen();
      else await target.requestFullscreen();
    } catch { /* The allocated inline viewport remains available. */ }
  };

  return <div ref={rootRef} className={`lycium-application-embed ${responsiveLayout ? "lycium-application-embed--responsive" : ""} ${className}`.trim()} data-application-id={applicationId} aria-busy={!frameReady} style={{ position:"relative", aspectRatio: height || responsiveLayout ? undefined : `${descriptor.viewport.width} / ${descriptor.viewport.height}`, height: responsiveLayout ? reportedHeight ?? height ?? responsiveFallbackHeight : height, maxWidth }}>
    {!frameReady && <div className="lycium-embed-loading"><WorkspaceSkeleton/></div>}
    <iframe
      key={resetKey}
      ref={iframeRef}
      src={framePath}
      title={title ?? descriptor.title}
      loading="lazy"
      sandbox="allow-scripts allow-same-origin allow-forms allow-downloads"
      allow="fullscreen; clipboard-read; clipboard-write"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
      tabIndex={permissions.allowInteraction ? 0 : -1}
      onLoad={() => { initialized.current = false; setFrameReady(true); }}
      style={responsiveLayout ? { position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 } : { position: "absolute", width: descriptor.viewport.width, height: descriptor.viewport.height, left: fit.left, top: fit.top, transform: `scale(${fit.scale})`, transformOrigin: "top left", visibility: fit.scale > 0 ? "visible" : "hidden" }}
    />
    {showControls && <div className="lycium-application-embed-controls">
      <button type="button" onClick={reset} aria-label={`Reset ${title ?? descriptor.title}`} title="Reset application"><RotateCcw size={15}/></button>
      <button type="button" onClick={() => void expand()} aria-label={expanded ? "Exit expanded application" : `Expand ${title ?? descriptor.title}`} title={expanded ? "Exit expanded view" : "Expand application"}><Maximize2 size={15}/></button>
    </div>}
  </div>;
}
