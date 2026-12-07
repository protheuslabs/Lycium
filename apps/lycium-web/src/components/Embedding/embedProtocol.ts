export const EMBED_PROTOCOL_VERSION = 1 as const;
import { isValidVideoReference, type VideoReference } from "../Video/videoSource";
import { parseParticleDocument } from "../Particle/particleModel";
import { parseParticleCommand } from "../Particle/particleCommands";

export type EmbedApplicationId = "periodic-table" | "atom-studio" | "molecule-studio" | "reaction-studio" | "blackboard" | "slideshow" | "assessment" | "library-reader" | "video-player" | "particle-studio";
export type EmbedPermissions = { allowInteraction: boolean; allowAssistance: boolean };
export type EmbedTheme = "light" | "dark" | "auto";

export function constrainEmbedPermissions(parent: EmbedPermissions, requested: EmbedPermissions): EmbedPermissions {
  return { allowInteraction: parent.allowInteraction && requested.allowInteraction, allowAssistance: parent.allowAssistance && requested.allowAssistance };
}

export type EmbedConfig = {
  selectedSymbols?: string[];
  initialTab?: "properties" | "electrons" | "trends" | "compare";
  atomDocument?: unknown;
  atomMode?: "guided" | "independent" | "assessment";
  atomView?: "construction" | "configuration";
  blackboardDocument?: unknown;
  moleculeDocument?: unknown;
  reactionDocument?: unknown;
  presentationLayout?: "fixed" | "responsive";
  applicationLayout?: "fixed" | "responsive";
  presentationDocument?: unknown;
  presentationRef?: string;
  presentationVersion?: number;
  slideIndices?: number[];
  utilityInitialInput?: string;
  assessmentDocument?: unknown;
  assessmentRef?: string;
  assessmentVersion?: number;
  libraryReference?: { publicationId: string; editionId?: string; startSection?: string; endSection?: string; startPdfPage?: number; endPdfPage?: number; startPrintedPageLabel?: string; endPrintedPageLabel?: string; mode?: "full" | "position" | "excerpt" };
  videoReference?: VideoReference;
  controlledPlayback?: boolean;
  particleDocument?: unknown;
  particleSequence?: unknown[];
};

export type HostToEmbedMessage =
  | { protocol: 1; type: "initialize"; applicationId: EmbedApplicationId; config: EmbedConfig; permissions: EmbedPermissions; theme: EmbedTheme }
  | { protocol: 1; type: "transition-to"; applicationId: "atom-studio" | "molecule-studio" | "blackboard"; config: EmbedConfig; transitionId: string; instant?: boolean }
  | { protocol: 1; type: "reset"; applicationId: EmbedApplicationId }
  | { protocol: 1; type: "get-state"; applicationId: EmbedApplicationId }
  | { protocol: 1; type: "seek-video"; applicationId: "video-player"; seconds: number }
  | { protocol: 1; type: "video-playback"; applicationId: "video-player"; operation: "play" | "pause" | "captions-on" | "captions-off" | "set-volume" | "set-rate"; token: string; value?: number }
  | { protocol: 1; type: "reaction-command"; applicationId: "reaction-studio"; operation: "play" | "pause" | "reset" | "complete"; token: string };

export type EmbedToHostMessage =
  | { protocol: 1; type: "ready"; applicationId: EmbedApplicationId }
  | { protocol: 1; type: "resize"; applicationId: EmbedApplicationId; height: number }
  | { protocol: 1; type: "state"; applicationId: EmbedApplicationId; state: unknown }
  | { protocol: 1; type: "completed"; applicationId: EmbedApplicationId; result?: unknown }
  | { protocol: 1; type: "media-position"; applicationId: "video-player"; positionSeconds: number; durationSeconds: number | null }
  | { protocol: 1; type: "scroll"; applicationId: "slideshow"; deltaY: number };

export const EMBED_APPLICATIONS: Record<EmbedApplicationId, { title: string; viewport: { width: number; height: number } }> = {
  "periodic-table": { title: "Periodic Table", viewport: { width: 1440, height: 900 } },
  "atom-studio": { title: "Atom Studio", viewport: { width: 1280, height: 820 } },
  "molecule-studio": { title: "Molecule Studio", viewport: { width: 1280, height: 820 } },
  "reaction-studio": { title: "Reaction Studio", viewport: { width: 1280, height: 900 } },
  blackboard: { title: "Blackboard", viewport: { width: 1280, height: 820 } },
  slideshow: { title: "Slideshow", viewport: { width: 1280, height: 980 } },
  assessment: { title: "Assessment", viewport: { width: 1280, height: 900 } },
  "library-reader": { title: "Library Reader", viewport: { width: 1440, height: 980 } },
  "video-player": { title: "Video Player", viewport: { width: 1280, height: 900 } },
  "particle-studio": { title: "Particle Studio", viewport: { width: 1280, height: 900 } },
};

export function isEmbedApplicationId(value: unknown): value is EmbedApplicationId {
  return typeof value === "string" && Object.hasOwn(EMBED_APPLICATIONS, value);
}

export function isEmbedToHostMessage(value: unknown): value is EmbedToHostMessage {
  if (!value || typeof value !== "object") return false;
  try { const message=value as Record<string,unknown>, limit=message.applicationId==="particle-studio"&&message.type==="state"?96_000:24_000; if (JSON.stringify(value).length > limit) return false; } catch { return false; }
  const message = value as Record<string, unknown>;
  if (message.protocol !== EMBED_PROTOCOL_VERSION || !isEmbedApplicationId(message.applicationId)) return false;
  if (message.type === "ready") return true;
  if (message.type === "resize") return typeof message.height === "number" && Number.isFinite(message.height) && message.height >= 240 && message.height <= 4096;
  if (message.type === "state") return Object.hasOwn(message, "state");
  if (message.type === "completed") return true;
  if (message.type === "media-position") return message.applicationId === "video-player" && typeof message.positionSeconds === "number" && Number.isFinite(message.positionSeconds) && message.positionSeconds >= 0 && (message.durationSeconds === null || (typeof message.durationSeconds === "number" && Number.isFinite(message.durationSeconds) && message.durationSeconds > 0));
  if (message.type === "scroll") return message.applicationId === "slideshow" && typeof message.deltaY === "number" && Number.isFinite(message.deltaY) && Math.abs(message.deltaY) <= 1200;
  return false;
}

export function isHostToEmbedMessage(value: unknown, expectedApplication: EmbedApplicationId): value is HostToEmbedMessage {
  if (!value || typeof value !== "object") return false;
  const message = value as Record<string, unknown>;
  if (message.protocol !== EMBED_PROTOCOL_VERSION || message.applicationId !== expectedApplication) return false;
  if (message.type === "initialize") {
    try { if (JSON.stringify(value).length > 2_000_000) return false; } catch { return false; }
    return Boolean(message.config && typeof message.config === "object" && !Array.isArray(message.config)
      && message.permissions && typeof message.permissions === "object"
      && typeof (message.permissions as Record<string, unknown>).allowInteraction === "boolean"
      && typeof (message.permissions as Record<string, unknown>).allowAssistance === "boolean"
      && ["light", "dark", "auto"].includes(message.theme as string)
      && (expectedApplication !== "video-player" || isValidVideoReference((message.config as EmbedConfig).videoReference))
      && validateParticleEmbedConfig(expectedApplication, message.config as EmbedConfig));
  }
  if (message.type === "transition-to") {
    if (expectedApplication !== "atom-studio" && expectedApplication !== "blackboard" && expectedApplication !== "molecule-studio") return false;
    try {
      if (typeof message.transitionId !== "string" || message.transitionId.length > 120 || !message.config || typeof message.config !== "object" || Array.isArray(message.config) || JSON.stringify(message.config).length > 2_000_000 || (message.instant !== undefined && typeof message.instant !== "boolean")) return false;
      const config = message.config as Record<string, unknown>;
      const key = expectedApplication === "atom-studio" ? "atomDocument" : expectedApplication === "blackboard" ? "blackboardDocument" : "moleculeDocument";
      return Object.hasOwn(config, key);
    } catch { return false; }
  }
  if (message.type === "seek-video") return expectedApplication === "video-player" && typeof message.seconds === "number" && Number.isFinite(message.seconds) && message.seconds >= 0 && message.seconds <= 86_400;
  if (message.type === "video-playback") {
    if (expectedApplication !== "video-player" || typeof message.token !== "string" || !/^[A-Za-z0-9._:-]{1,120}$/.test(message.token)) return false;
    if (["play", "pause", "captions-on", "captions-off"].includes(String(message.operation))) return message.value === undefined;
    if (message.operation === "set-volume") return typeof message.value === "number" && Number.isFinite(message.value) && message.value >= 0 && message.value <= 1;
    if (message.operation === "set-rate") return [0.75, 1, 1.25, 1.5].includes(message.value as number);
    return false;
  }
  if (message.type === "reaction-command") return expectedApplication === "reaction-studio" && ["play", "pause", "reset", "complete"].includes(String(message.operation)) && typeof message.token === "string" && /^[A-Za-z0-9._:-]{1,120}$/.test(message.token);
  return message.type === "reset" || message.type === "get-state";
}

function validateParticleEmbedConfig(application: EmbedApplicationId, config: EmbedConfig): boolean {
  if (application !== "particle-studio") return config.particleDocument === undefined && config.particleSequence === undefined;
  try {
    if (config.particleDocument !== undefined) parseParticleDocument(config.particleDocument);
    if (config.particleSequence !== undefined && (!Array.isArray(config.particleSequence) || config.particleSequence.length > 120 || config.particleSequence.some(command => { try { parseParticleCommand(command); return false; } catch { return true; } }))) return false;
    return Object.keys(config).every(key => ["particleDocument", "particleSequence", "applicationLayout"].includes(key));
  } catch { return false; }
}

export function encodeEmbedMessage(message: HostToEmbedMessage): string {
  const encoded = JSON.stringify(message);
  if (encoded.length > 2_000_000) throw new Error("Embedded application configuration is too large.");
  return encoded;
}
