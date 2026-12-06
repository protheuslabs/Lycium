"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Maximize2, RotateCcw } from "lucide-react";
import { EMBED_APPLICATIONS, EMBED_PROTOCOL_VERSION, encodeEmbedMessage, isEmbedToHostMessage, type EmbedApplicationId, type EmbedConfig, type EmbedPermissions, type EmbedTheme, type HostToEmbedMessage } from "./embedProtocol";
import { fitProportionally } from "./proportionalLayout";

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
};

export default function NativeApplicationEmbed({ applicationId, config = {}, permissions = { allowInteraction: true, allowAssistance: true }, theme = "auto", height, maxWidth, title, className = "", onStateChange, onComplete, requestStateToken, responsivePresentation = false, responsiveContent = false }: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const initialized = useRef(false);
  const [resetKey, setResetKey] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [available, setAvailable] = useState({ width: 0, height: 0 });
  const [reportedHeight, setReportedHeight] = useState<number | null>(null);
  const descriptor = EMBED_APPLICATIONS[applicationId];
  const responsiveLayout = responsivePresentation || responsiveContent;
  const fit = fitProportionally(available.width, available.height, descriptor.viewport.width, descriptor.viewport.height);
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

  const initialize = useCallback(() => {
    initialized.current = true;
    send({ protocol: EMBED_PROTOCOL_VERSION, type: "initialize", applicationId, config: normalizedConfig, permissions: normalizedPermissions, theme });
  }, [applicationId, normalizedConfig, normalizedPermissions, theme, send]);
  const initializeRef = useRef(initialize);
  initializeRef.current = initialize;

  const previousConfig = useRef(normalizedConfig);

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
    const onMessage = (event: MessageEvent<unknown>) => {
      if (event.source !== frame.contentWindow || event.origin !== new URL(frame.src, window.location.href).origin || !isEmbedToHostMessage(event.data) || event.data.applicationId !== applicationId) return;
      if (event.data.type === "ready") initialize();
      if (event.data.type === "resize" && responsiveLayout) setReportedHeight(Math.round(event.data.height));
      if (event.data.type === "state") onStateChange?.(event.data.state);
      if (event.data.type === "completed") onComplete?.(event.data.result);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [applicationId, initialize, onComplete, onStateChange, responsiveLayout, resetKey]);

  useEffect(() => {
    if (!initialized.current || previousConfig.current === normalizedConfig) { previousConfig.current = normalizedConfig; return; }
    if (applicationId === "atom-studio" || applicationId === "blackboard") {
      send({ protocol: EMBED_PROTOCOL_VERSION, type: "transition-to", applicationId, config: normalizedConfig, transitionId: `${Date.now()}-${resetKey}` });
    } else initialize();
    previousConfig.current = normalizedConfig;
  }, [applicationId, initialize, normalizedConfig, resetKey, send]);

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

  return <div ref={rootRef} className={`lycium-application-embed ${responsiveLayout ? "lycium-application-embed--responsive" : ""} ${className}`.trim()} data-application-id={applicationId} style={{ aspectRatio: height || responsiveLayout ? undefined : `${descriptor.viewport.width} / ${descriptor.viewport.height}`, height: responsiveLayout ? reportedHeight ?? height : height, maxWidth }}>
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
      onLoad={() => { initialized.current = false; }}
      style={responsiveLayout ? { position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 } : { position: "absolute", width: descriptor.viewport.width, height: descriptor.viewport.height, left: fit.left, top: fit.top, transform: `scale(${fit.scale})`, transformOrigin: "top left", visibility: fit.scale > 0 ? "visible" : "hidden" }}
    />
    <div className="lycium-application-embed-controls">
      <button type="button" onClick={reset} aria-label={`Reset ${title ?? descriptor.title}`} title="Reset application"><RotateCcw size={15}/></button>
      <button type="button" onClick={() => void expand()} aria-label={expanded ? "Exit expanded application" : `Expand ${title ?? descriptor.title}`} title={expanded ? "Exit expanded view" : "Expand application"}><Maximize2 size={15}/></button>
    </div>
  </div>;
}
