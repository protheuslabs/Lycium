export type PomodoroSoundId = "chime" | "ring" | "digital" | "soft";

export type PomodoroSoundPrefs = {
  focusSound: PomodoroSoundId;
  breakSound: PomodoroSoundId;
  volume: number;
  repeatUntilDismissed: boolean;
  tickingEnabled: boolean;
};

export const DEFAULT_SOUND_PREFS: PomodoroSoundPrefs = {
  focusSound: "chime",
  breakSound: "soft",
  volume: 0.7,
  repeatUntilDismissed: false,
  tickingEnabled: false,
};

const SOUND_PREFS_KEY = "lycium-pomodoro-sound-prefs:v1";
let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) sharedCtx = new Ctx();
  if (sharedCtx.state === "suspended") void sharedCtx.resume();
  return sharedCtx;
}

export function loadSoundPrefs(): PomodoroSoundPrefs {
  try {
    const raw = localStorage.getItem(SOUND_PREFS_KEY);
    if (!raw) return DEFAULT_SOUND_PREFS;
    const parsed = JSON.parse(raw) as Partial<PomodoroSoundPrefs>;
    return {
      focusSound: parsed.focusSound ?? DEFAULT_SOUND_PREFS.focusSound,
      breakSound: parsed.breakSound ?? DEFAULT_SOUND_PREFS.breakSound,
      volume: typeof parsed.volume === "number" ? Math.max(0, Math.min(1, parsed.volume)) : DEFAULT_SOUND_PREFS.volume,
      repeatUntilDismissed: Boolean(parsed.repeatUntilDismissed),
      tickingEnabled: Boolean(parsed.tickingEnabled),
    };
  } catch {
    return DEFAULT_SOUND_PREFS;
  }
}

export function saveSoundPrefs(prefs: PomodoroSoundPrefs): void {
  try {
    localStorage.setItem(SOUND_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* Optional */
  }
}

export function playAlarmSound(soundId: PomodoroSoundId, volume = 0.7): void {
  const ctx = getAudioContext();
  if (!ctx || volume <= 0) return;
  const now = ctx.currentTime;
  const gainLevel = Math.max(0.02, Math.min(1, volume)) * 0.35;

  const tone = (freq: number, startOffset: number, duration: number, type: OscillatorType = "sine") => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + startOffset);
    gain.gain.setValueAtTime(0.001, now + startOffset);
    gain.gain.exponentialRampToValueAtTime(gainLevel, now + startOffset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.02);
  };

  if (soundId === "chime") {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => tone(f, idx * 0.14, 0.75, "sine"));
  } else if (soundId === "ring") {
    for (let i = 0; i < 4; i += 1) {
      tone(880, i * 0.18, 0.16, "triangle");
      tone(1318.5, i * 0.18, 0.16, "sine");
    }
  } else if (soundId === "digital") {
    [0, 0.2, 0.4].forEach((t) => tone(987.77, t, 0.12, "square"));
  } else {
    tone(440, 0, 0.55, "sine");
    tone(554.37, 0.18, 0.65, "sine");
  }
}

export function playTickSound(volume = 0.25): void {
  const ctx = getAudioContext();
  if (!ctx || volume <= 0) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(1100, now);
  gain.gain.setValueAtTime(Math.max(0.01, volume * 0.08), now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.03);
}
