export const DATAMIND_EMBED_ORIGIN = "https://embed.datamind.fm";

export type StudyRadioPlaybackState = {
  playing: boolean;
  muted: boolean;
  volume: number;
  title: string;
};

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
