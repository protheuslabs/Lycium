export const DATAMIND_EMBED_ORIGIN = "https://embed.datamind.fm";
export const STUDY_RADIO_OPEN_EVENT = "lycium:radio-open";
export const STUDY_RADIO_COMMAND_EVENT = "lycium:radio-command";
export const STUDY_RADIO_STATE_EVENT = "lycium:radio-state";
export const STUDY_RADIO_FAVORITE_KEY = "lycium-study-radio-favorite";
export const STUDY_RADIO_AMBIENT_KEY = "lycium-ambient-levels";

export type StudyRadioCommand = "play" | "stop" | "mute" | "unmute" | "setVolume";
export type StudyRadioCommandRequest = { command: StudyRadioCommand; value?: number };

export type StudyRadioPlaybackState = {
  playing: boolean;
  muted: boolean;
  volume: number;
  title: string;
};

export function isStudyRadioCommandRequest(value: unknown): value is StudyRadioCommandRequest {
  if (!value || typeof value !== "object") return false;
  const request = value as { command?: unknown; value?: unknown };
  if (!["play", "stop", "mute", "unmute", "setVolume"].includes(String(request.command))) return false;
  return request.command !== "setVolume" || (typeof request.value === "number" && Number.isFinite(request.value));
}

export function readStudyRadioAmbientLevels(storageValue: string | null): { Rain: number; Fireplace: number; "Brown noise": number } {
  try {
    const parsed: unknown = storageValue ? JSON.parse(storageValue) : {};
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { Rain: 0, Fireplace: 0, "Brown noise": 0 };
    const values = parsed as Record<string, unknown>;
    const level = (name: string) => typeof values[name] === "number" && Number.isFinite(values[name])
      ? Math.min(100, Math.max(0, Math.round(values[name] as number)))
      : 0;
    return { Rain: level("Rain"), Fireplace: level("Fireplace"), "Brown noise": level("Brown noise") };
  } catch {
    return { Rain: 0, Fireplace: 0, "Brown noise": 0 };
  }
}

export function parseDataMindStateMessage(
  origin: string,
  source: unknown,
  expectedSource: unknown,
  data: unknown,
): StudyRadioPlaybackState | null {
  if (origin !== DATAMIND_EMBED_ORIGIN || !expectedSource || source !== expectedSource) return null;
  if (!data || typeof data !== "object") return null;

  const message = data as { type?: unknown; state?: unknown; nowPlaying?: unknown };
  if (message.type !== "dmfm:state" || !message.state || typeof message.state !== "object") return null;

  const state = message.state as { playing?: unknown; muted?: unknown; volume?: unknown };
  const nowPlaying = message.nowPlaying && typeof message.nowPlaying === "object"
    ? message.nowPlaying as { title?: unknown }
    : null;
  const volume = typeof state.volume === "number" && Number.isFinite(state.volume)
    ? Math.min(1, Math.max(0, state.volume))
    : 0.5;

  return {
    playing: Boolean(state.playing),
    muted: Boolean(state.muted),
    volume,
    title: typeof nowPlaying?.title === "string" && nowPlaying.title.trim() ? nowPlaying.title : "Live station",
  };
}
