"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
const AtomStudio = dynamic(() => import("../Atom/AtomStudio"), { ssr: false });
const PeriodicTable = dynamic(() => import("../PeriodicTable/PeriodicTable"), { ssr: false });
const CourseSlideshowBlock = dynamic(() => import("../ContentView/CourseSlideshowBlock"), { ssr: false });
const AssessmentApplication = dynamic(() => import("../Assessments/AssessmentApplication"), { ssr: false });
const LibraryWorkspace = dynamic(() => import("../Library/LibraryWorkspace"), { ssr: false });
const VideoPlayerApplication = dynamic(() => import("../Video/VideoPlayerApplication"), { ssr: false });
import { EMPTY_ATOM, parseAtomicDocument, type AtomicDocument } from "../Atom/atomicModel";
import { resolveAtomAssistance } from "../Atom/atomConfig";
import type { PeriodicTableTab } from "../PeriodicTable/PeriodicTable";
import { getElement } from "../../chemistry-core";
import { getPublishedEducationalArtifact } from "../../runtime/supabaseEducationalArtifactRepository";
import ProportionalViewport from "./ProportionalViewport";
import { EMBED_APPLICATIONS, EMBED_PROTOCOL_VERSION, isEmbedApplicationId, isHostToEmbedMessage, type EmbedApplicationId, type EmbedConfig, type EmbedPermissions, type EmbedTheme, type HostToEmbedMessage } from "./embedProtocol";
import "./embedding.css";

function parseInitialPublicConfig(applicationId: EmbedApplicationId): EmbedConfig {
  if (applicationId !== "periodic-table" || typeof window === "undefined") return {};
  const symbols = (new URLSearchParams(window.location.search).get("element") ?? "C").split(",").filter(value => getElement(value)).slice(0, 3);
  return { selectedSymbols: symbols.length ? symbols : ["C"], initialTab: "properties" };
}

export default function EmbedApplicationPage({ applicationId: requestedId }: { applicationId: string }) {
  const applicationId = isEmbedApplicationId(requestedId) ? requestedId : null;
  const initialized = useRef(false);
  const configRef = useRef<EmbedConfig>({});
  const [config, setConfig] = useState<EmbedConfig>({});
  const [permissions, setPermissions] = useState<EmbedPermissions>({ allowInteraction: true, allowAssistance: true });
  const [theme, setTheme] = useState<EmbedTheme>("auto");
  const [instanceKey, setInstanceKey] = useState(0);
  const [queryConfig, setQueryConfig] = useState<EmbedConfig>({});
  const [remoteAssessment, setRemoteAssessment] = useState<unknown>(null);
  const [assessmentLoading, setAssessmentLoading] = useState(false);
  const stateRef = useRef<unknown>(null);
  const slideshowPosition = useRef<unknown>(null);
  const nestedApplicationStates = useRef<Record<string, unknown>>({});
  const parentOrigin = useRef<string | null>(null);

  useEffect(() => { if (applicationId) setQueryConfig(parseInitialPublicConfig(applicationId)); }, [applicationId]);
  useEffect(() => { configRef.current = config; }, [config]);

  const send = useCallback((type: "ready" | "state" | "completed", state?: unknown) => {
    if (window.parent === window || !applicationId) return;
    // Learner-created state is available to the Lycium parent, never to a third-party embedding site.
    if (type !== "ready" && parentOrigin.current !== window.location.origin) return;
    const message = type === "ready"
      ? { protocol: EMBED_PROTOCOL_VERSION, type, applicationId }
      : type === "state" ? { protocol: EMBED_PROTOCOL_VERSION, type, applicationId, state } : { protocol: EMBED_PROTOCOL_VERSION, type, applicationId, result: state };
    try {
      if (JSON.stringify(message).length <= 24_000) window.parent.postMessage(message, parentOrigin.current ?? "*");
    } catch { /* ignore unserializable state */ }
  }, [applicationId]);

  useEffect(() => {
    if (!applicationId) return;
    const onMessage = (event: MessageEvent<unknown>) => {
      if (event.source !== window.parent || !isHostToEmbedMessage(event.data, applicationId)) return;
      parentOrigin.current = event.origin;
      const message = event.data as HostToEmbedMessage;
      if (message.type === "initialize") {
        initialized.current = true;
        configRef.current = message.config;
        if (applicationId === "periodic-table") {
          const publicConfig = { ...parseInitialPublicConfig(applicationId), ...message.config };
          const symbols = Array.isArray(publicConfig.selectedSymbols) ? publicConfig.selectedSymbols.filter(symbol => typeof symbol === "string" && getElement(symbol)).slice(0, 3) : ["C"];
          stateRef.current = { selectedSymbols: symbols.length ? symbols : ["C"], tab: ["properties", "electrons", "trends", "compare"].includes(String(publicConfig.initialTab)) ? publicConfig.initialTab : "properties", trend: "atomicMass", query: "" };
        } else if (applicationId === "atom-studio") stateRef.current = safeAtomDocument(message.config.atomDocument);
        else stateRef.current = null;
        setConfig(message.config);
        setPermissions(message.permissions);
        setTheme(message.theme);
        if (message.theme === "light" || message.theme === "dark") {
          document.documentElement.dataset.theme = message.theme;
          document.documentElement.style.colorScheme = message.theme;
        }
        setInstanceKey(value => value + 1);
      } else if (message.type === "reset") {
        stateRef.current = null;
        slideshowPosition.current = null;
        nestedApplicationStates.current = {};
        setInstanceKey(value => value + 1);
      } else if (message.type === "get-state") {
        send("state", stateRef.current);
      }
    };
    window.addEventListener("message", onMessage);
    const ready = window.setInterval(() => { if (!initialized.current) send("ready"); }, 250);
    send("ready");
    return () => { window.clearInterval(ready); window.removeEventListener("message", onMessage); };
  }, [applicationId, send]);

  const effectiveConfig = useMemo(() => ({ ...queryConfig, ...config }), [config, queryConfig]);
  useEffect(() => {
    let live = true;
    if (applicationId !== "assessment" || effectiveConfig.assessmentDocument || !effectiveConfig.assessmentRef || !effectiveConfig.assessmentVersion) {
      setRemoteAssessment(null); setAssessmentLoading(false); return;
    }
    setAssessmentLoading(true);
    void getPublishedEducationalArtifact(effectiveConfig.assessmentRef, effectiveConfig.assessmentVersion).then(value => {
      if (live) setRemoteAssessment(value?.document ?? null);
    }).catch(() => { if (live) setRemoteAssessment(null); }).finally(() => { if (live) setAssessmentLoading(false); });
    return () => { live = false; };
  }, [applicationId, effectiveConfig.assessmentDocument, effectiveConfig.assessmentRef, effectiveConfig.assessmentVersion]);
  const selectedSymbols = (effectiveConfig.selectedSymbols ?? []).filter(symbol => typeof symbol === "string" && getElement(symbol)).slice(0, 3);
  const initialTab = ["properties", "electrons", "trends", "compare"].includes(effectiveConfig.initialTab ?? "") ? effectiveConfig.initialTab as PeriodicTableTab : "properties";
  if (!applicationId) return <main className="lycium-embed-invalid">This Lycium application is not available for embedding.</main>;
  const viewport = EMBED_APPLICATIONS[applicationId].viewport;

  const frame = applicationId === "assessment"
    ? (effectiveConfig.assessmentDocument || remoteAssessment
      ? <AssessmentApplication key={instanceKey} embedded documentValue={effectiveConfig.assessmentDocument ?? remoteAssessment} permissions={permissions} onComplete={result => send("completed", result)} />
      : <main className="assessment-embed-error" role="status">{assessmentLoading ? "Loading assessment…" : "This assessment revision is not available."}</main>)
    : applicationId === "periodic-table"
    ? <PeriodicTable key={instanceKey} mode={permissions.allowInteraction ? "explore" : "readonly"} selection="multiple" defaultSelectedSymbols={selectedSymbols.length ? selectedSymbols : ["C"]} initialTab={initialTab} readOnly={!permissions.allowInteraction} onStateChange={state => { stateRef.current = state; send("state", state); }} />
    : applicationId === "library-reader"
      ? <LibraryWorkspace embedConfig={effectiveConfig.libraryReference} onProgress={state => { stateRef.current = state; send("state", state); }} onComplete={result => send("completed", result)} />
      : applicationId === "video-player"
        ? <VideoPlayerApplication reference={effectiveConfig.videoReference} onProgress={state => { stateRef.current = state; send("state", state); }} onComplete={result => send("completed", result)} />
    : applicationId === "atom-studio"
      ? <AtomStudio key={instanceKey} mode={!permissions.allowInteraction ? "readonly" : effectiveConfig.atomMode === "assessment" ? "assessment" : "embedded"} initialDocument={safeAtomDocument(effectiveConfig.atomDocument)} assistance={resolveAtomAssistance(!permissions.allowInteraction ? "readonly" : effectiveConfig.atomMode === "assessment" ? "assessment" : "embedded", effectiveConfig.atomMode === "independent" || !permissions.allowAssistance ? "independent" : "guided")} onChange={state => { stateRef.current = state; send("state", state); }} />
      : <CourseSlideshowBlock key={instanceKey} presentationDocument={effectiveConfig.presentationDocument} presentationRef={effectiveConfig.presentationRef} presentationVersion={effectiveConfig.presentationVersion} slideIndices={effectiveConfig.slideIndices} utilityInitialInput={effectiveConfig.utilityInitialInput} interactiveApplications={permissions.allowInteraction} applicationPermissions={permissions} onStateChange={state => { slideshowPosition.current = state; stateRef.current = { slide: slideshowPosition.current, applications: nestedApplicationStates.current }; send("state", stateRef.current); }} onApplicationStateChange={(objectId, state) => { nestedApplicationStates.current = { ...nestedApplicationStates.current, [objectId]: state }; stateRef.current = { slide: slideshowPosition.current, applications: nestedApplicationStates.current }; send("state", stateRef.current); }} />;

  return <main className={`lycium-embed-page lycium-embed-${applicationId}`} data-embed-theme={theme}>
    <ProportionalViewport width={viewport.width} height={viewport.height}>{frame}</ProportionalViewport>
  </main>;
}

function safeAtomDocument(value: unknown): AtomicDocument {
  try { return value === undefined ? EMPTY_ATOM : parseAtomicDocument(value); } catch { return EMPTY_ATOM; }
}
