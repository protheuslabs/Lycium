"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
const AtomStudio = dynamic(() => import("../Atom/AtomStudio"), { ssr: false });
const MoleculeStudio = dynamic(() => import("../Molecule/MoleculeStudio"), { ssr: false });
const ReactionStudio = dynamic(() => import("../Reaction/ReactionStudio"), { ssr: false });
const PeriodicTable = dynamic(() => import("../PeriodicTable/PeriodicTable"), { ssr: false });
const CourseSlideshowBlock = dynamic(() => import("../ContentView/CourseSlideshowBlock"), { ssr: false });
const AssessmentApplication = dynamic(() => import("../Assessments/AssessmentApplication"), { ssr: false });
const LibraryWorkspace = dynamic(() => import("../Library/LibraryWorkspace"), { ssr: false });
const VideoPlayerApplication = dynamic(() => import("../Video/VideoPlayerApplication"), { ssr: false });
const ParticleStudio = dynamic(() => import("../Particle/ParticleStudio"), { ssr: false });
const BlackboardEmbedView = dynamic(() => import("../Blackboard/BlackboardEmbedView"), { ssr: false });
import { EMPTY_ATOM, parseAtomicDocument, type AtomicDocument } from "../Atom/atomicModel";
import { resolveAtomAssistance } from "../Atom/atomConfig";
import { EMPTY_MOLECULE, parseMoleculeDocument, STARTER_MOLECULE, type MoleculeDocument } from "../Molecule/moleculeModel";
import { parseReactionDocument, REACTION_EXAMPLES, type ReactionDocument } from "../Reaction/reactionModel";
import type { PeriodicTableTab } from "../PeriodicTable/PeriodicTable";
import { getElement } from "../../chemistry-core";
import { getPublishedEducationalArtifact } from "../../runtime/supabaseEducationalArtifactRepository";
import { parseBlackboard } from "../Blackboard/blackboardModel";
import ProportionalViewport from "./ProportionalViewport";
import { EMBED_APPLICATIONS, EMBED_PROTOCOL_VERSION, isEmbedApplicationId, isHostToEmbedMessage, type EmbedApplicationId, type EmbedConfig, type EmbedPermissions, type EmbedTheme, type HostToEmbedMessage } from "./embedProtocol";
import "./embedding.css";

function parseInitialPublicConfig(applicationId: EmbedApplicationId): EmbedConfig {
  if (typeof window === "undefined") return {};
  const responsive = new URLSearchParams(window.location.search).get("layout") === "responsive";
  if (applicationId === "slideshow") return { presentationLayout: responsive ? "responsive" : "fixed", applicationLayout: responsive ? "responsive" : "fixed" };
  if (responsive) return { applicationLayout: "responsive" };
  if (applicationId !== "periodic-table") return {};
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
  const [transitionSequence, setTransitionSequence] = useState(0);
  const [transitionId, setTransitionId] = useState<string | undefined>();
  const [transitionInstant, setTransitionInstant] = useState(false);
  const [videoSeekTarget, setVideoSeekTarget] = useState<number | undefined>();
  const [videoPlaybackCommand, setVideoPlaybackCommand] = useState<{ operation: "play" | "pause" | "captions-on" | "captions-off"; token: string }>();
  const [reactionCommand, setReactionCommand] = useState<{ operation: "play" | "pause" | "reset" | "complete"; token: string } | undefined>();
  const [queryConfig, setQueryConfig] = useState<EmbedConfig>({});
  const [remoteAssessment, setRemoteAssessment] = useState<unknown>(null);
  const [assessmentLoading, setAssessmentLoading] = useState(false);
  const stateRef = useRef<unknown>(null);
  const slideshowPosition = useRef<unknown>(null);
  const nestedApplicationStates = useRef<Record<string, unknown>>({});
  const parentOrigin = useRef<string | null>(null);

  useEffect(() => { if (applicationId) setQueryConfig(parseInitialPublicConfig(applicationId)); }, [applicationId]);
  useEffect(() => { configRef.current = config; }, [config]);

  const send = useCallback((type: "ready" | "state" | "completed" | "resize" | "media-position", state?: unknown) => {
    if (window.parent === window || !applicationId) return;
    // Learner-created state is available to the Lycium parent, never to a third-party embedding site.
    if (type !== "ready" && parentOrigin.current !== window.location.origin) return;
    const message = type === "ready"
      ? { protocol: EMBED_PROTOCOL_VERSION, type, applicationId }
      : type === "resize" ? { protocol: EMBED_PROTOCOL_VERSION, type, applicationId, height: state }
      : type === "media-position" ? { protocol: EMBED_PROTOCOL_VERSION, type, applicationId, ...(state as { positionSeconds: number; durationSeconds: number | null }) }
      : type === "state" ? { protocol: EMBED_PROTOCOL_VERSION, type, applicationId, state } : { protocol: EMBED_PROTOCOL_VERSION, type, applicationId, result: state };
    try {
      const messageLimit = applicationId === "particle-studio" && type === "state" ? 96_000 : 24_000;
      if (JSON.stringify(message).length <= messageLimit) window.parent.postMessage(message, parentOrigin.current ?? "*");
    } catch { /* ignore unserializable state */ }
  }, [applicationId]);
  const reportVideoProgress = useCallback((state: unknown) => { stateRef.current = state; send("state", state); }, [send]);
  const reportVideoPosition = useCallback((state: { positionSeconds: number; durationSeconds: number | null }) => send("media-position", state), [send]);
  const reportVideoComplete = useCallback((result?: unknown) => send("completed", result), [send]);

  useEffect(() => {
    if (!applicationId) return;
    const onMessage = (event: MessageEvent<unknown>) => {
      if (event.source !== window.parent || !isHostToEmbedMessage(event.data, applicationId)) return;
      parentOrigin.current = event.origin;
      const message = event.data as HostToEmbedMessage;
      if (message.type === "initialize") {
        const wasInitialized = initialized.current;
        initialized.current = true;
        configRef.current = message.config;
        if (applicationId === "periodic-table") {
          const publicConfig = { ...parseInitialPublicConfig(applicationId), ...message.config };
          const symbols = Array.isArray(publicConfig.selectedSymbols) ? publicConfig.selectedSymbols.filter(symbol => typeof symbol === "string" && getElement(symbol)).slice(0, 3) : ["C"];
          stateRef.current = { selectedSymbols: symbols.length ? symbols : ["C"], tab: ["properties", "electrons", "trends", "compare"].includes(String(publicConfig.initialTab)) ? publicConfig.initialTab : "properties", trend: "atomicMass", query: "" };
        } else if (applicationId === "atom-studio") stateRef.current = safeAtomDocument(message.config.atomDocument);
        else if (applicationId === "molecule-studio") stateRef.current = safeMoleculeDocument(message.config.moleculeDocument);
        else if (applicationId === "reaction-studio") stateRef.current = safeReactionDocument(message.config.reactionDocument);
        else if (applicationId === "blackboard") { try { stateRef.current = parseBlackboard(message.config.blackboardDocument); } catch { stateRef.current = null; } }
        else if (applicationId !== "particle-studio" || !wasInitialized) stateRef.current = null;
        setConfig(message.config);
        setPermissions(message.permissions);
        setTheme(message.theme);
        if (message.theme === "light" || message.theme === "dark") {
          document.documentElement.dataset.theme = message.theme;
          document.documentElement.style.colorScheme = message.theme;
        }
        if (applicationId !== "particle-studio" || !wasInitialized) setInstanceKey(value => value + 1);
      } else if (message.type === "transition-to") {
        try {
          if (applicationId === "atom-studio") stateRef.current = parseAtomicDocument(message.config.atomDocument);
          else if (applicationId === "blackboard") stateRef.current = parseBlackboard(message.config.blackboardDocument);
          else if (applicationId === "molecule-studio") stateRef.current = parseMoleculeDocument(message.config.moleculeDocument);
          else return;
        } catch { return; }
        configRef.current = message.config;
        setConfig(message.config);
        setTransitionId(message.instant ? undefined : message.transitionId);
        setTransitionInstant(message.instant === true);
        setTransitionSequence(value => value + 1);
      } else if (message.type === "seek-video" && applicationId === "video-player") {
        if (event.origin !== window.location.origin || parentOrigin.current !== window.location.origin) return;
        setVideoSeekTarget(message.seconds);
      } else if (message.type === "video-playback" && applicationId === "video-player") {
        if (event.origin !== window.location.origin || parentOrigin.current !== window.location.origin) return;
        setVideoPlaybackCommand({ operation: message.operation, token: message.token });
      } else if (message.type === "reaction-command" && applicationId === "reaction-studio") {
        if (event.origin !== window.location.origin || parentOrigin.current !== window.location.origin) return;
        setReactionCommand({ operation: message.operation, token: message.token });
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
  const responsiveSlideshow = applicationId === "slideshow" && effectiveConfig.presentationLayout === "responsive";
  const responsiveContent = responsiveSlideshow || effectiveConfig.applicationLayout === "responsive";
  useEffect(() => {
    if (!responsiveContent) return;
    const page = document.querySelector<HTMLElement>(".lycium-embed-page[data-embed-layout=responsive]");
    if (!page) return;
    const previousBodyMinHeight = document.body.style.minHeight;
    document.body.style.minHeight = "0";
    let frame = 0;
    const reportHeight = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => send("resize", page.scrollHeight));
    };
    const observer = new ResizeObserver(reportHeight);
    observer.observe(page);
    observer.observe(document.body);
    reportHeight();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.body.style.minHeight = previousBodyMinHeight;
    };
  }, [responsiveContent, send]);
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
    : applicationId === "particle-studio"
      ? <ParticleStudio key={instanceKey} mode={!permissions.allowInteraction ? "readonly" : "embedded"} initialDocument={effectiveConfig.particleDocument} sequence={effectiveConfig.particleSequence} permissions={permissions} theme={theme} onChange={state => { stateRef.current = state; send("state", state); }} />
    : applicationId === "periodic-table"
    ? <PeriodicTable key={instanceKey} mode={permissions.allowInteraction ? "explore" : "readonly"} selection="multiple" defaultSelectedSymbols={selectedSymbols.length ? selectedSymbols : ["C"]} initialTab={initialTab} readOnly={!permissions.allowInteraction} onStateChange={state => { stateRef.current = state; send("state", state); }} />
    : applicationId === "library-reader"
      ? <LibraryWorkspace embedConfig={effectiveConfig.libraryReference} onProgress={state => { stateRef.current = state; send("state", state); }} onComplete={result => send("completed", result)} />
      : applicationId === "video-player"
        ? <VideoPlayerApplication reference={effectiveConfig.videoReference} seekTarget={videoSeekTarget} playbackCommand={videoPlaybackCommand} controlledPlayback={effectiveConfig.controlledPlayback === true} onProgress={reportVideoProgress} onPosition={reportVideoPosition} onComplete={reportVideoComplete} />
    : applicationId === "atom-studio"
      ? <AtomStudio key={instanceKey} mode={!permissions.allowInteraction ? "readonly" : effectiveConfig.atomMode === "assessment" ? "assessment" : "embedded"} initialDocument={safeAtomDocument(effectiveConfig.atomDocument)} initialView={effectiveConfig.atomView === "configuration" ? "configuration" : "construction"} transitionDocument={transitionSequence ? safeAtomDocument(effectiveConfig.atomDocument) : undefined} transitionSequence={transitionSequence} transitionInstant={transitionInstant} assistance={resolveAtomAssistance(!permissions.allowInteraction ? "readonly" : effectiveConfig.atomMode === "assessment" ? "assessment" : "embedded", effectiveConfig.atomMode === "independent" || !permissions.allowAssistance ? "independent" : "guided")} onChange={state => { stateRef.current = state; send("state", state); }} />
      : applicationId === "blackboard"
        ? <BlackboardEmbedView key={instanceKey} value={effectiveConfig.blackboardDocument} transitionId={transitionId}/>
      : applicationId === "molecule-studio"
        ? <MoleculeStudio key={instanceKey} mode={permissions.allowInteraction ? "embedded" : "readonly"} initialDocument={safeMoleculeDocument(effectiveConfig.moleculeDocument)} transitionDocument={transitionSequence ? safeMoleculeDocument(effectiveConfig.moleculeDocument) : undefined} transitionSequence={transitionSequence} transitionInstant={transitionInstant} assistance={permissions.allowAssistance ? "guided" : "independent"} allowImportExport={false} allowTemplates={permissions.allowInteraction && permissions.allowAssistance} onChange={state => { stateRef.current = state; send("state", state); }} />
        : applicationId === "reaction-studio" ? <ReactionStudio key={instanceKey} mode={permissions.allowInteraction ? "embedded" : "readonly"} initialDocument={safeReactionDocument(effectiveConfig.reactionDocument)} playbackCommand={reactionCommand} onPlaybackComplete={token => send("completed", { operation: "reaction-playback", token })} onChange={state => {stateRef.current=state;send("state",state);}} />
        : <CourseSlideshowBlock key={instanceKey} presentationDocument={effectiveConfig.presentationDocument} presentationRef={effectiveConfig.presentationRef} presentationVersion={effectiveConfig.presentationVersion} slideIndices={effectiveConfig.slideIndices} applicationPermissions={permissions} onStateChange={state => { slideshowPosition.current = state; stateRef.current = { slide: slideshowPosition.current, applications: nestedApplicationStates.current }; send("state", stateRef.current); }} onApplicationStateChange={(objectId, state) => { nestedApplicationStates.current = { ...nestedApplicationStates.current, [objectId]: state }; stateRef.current = { slide: slideshowPosition.current, applications: nestedApplicationStates.current }; send("state", stateRef.current); }} />;

  return <main className={`lycium-embed-page lycium-embed-${applicationId}`} data-embed-theme={theme} data-presentation-layout={responsiveSlideshow ? "responsive" : undefined} data-embed-layout={responsiveContent ? "responsive" : undefined} data-reader-layout={applicationId === "library-reader" ? "scrollable" : undefined}>
    {responsiveContent ? frame : <ProportionalViewport width={viewport.width} height={viewport.height}>{frame}</ProportionalViewport>}
  </main>;
}

function safeAtomDocument(value: unknown): AtomicDocument {
  try { return value === undefined ? EMPTY_ATOM : parseAtomicDocument(value); } catch { return EMPTY_ATOM; }
}

function safeMoleculeDocument(value: unknown): MoleculeDocument {
  try { return value === undefined ? STARTER_MOLECULE : parseMoleculeDocument(value); } catch { return EMPTY_MOLECULE; }
}
function safeReactionDocument(value:unknown):ReactionDocument { try{return value===undefined?REACTION_EXAMPLES.water.document:parseReactionDocument(value);}catch{return REACTION_EXAMPLES.water.document;} }
