export type PomodoroSoundId = "chime" | "ring" | "digital" | "soft";
export type AmbientSoundKind = "rain" | "fireplace" | "brown";

export type PomodoroSoundPrefs = {
  focusSound: PomodoroSoundId;
  breakSound: PomodoroSoundId;
  volume: number;
  repeatUntilDismissed: boolean;
  tickingEnabled: boolean;
};

export const DEFAULT_SOUND_PREFS: PomodoroSoundPrefs = {
  focusSound: "ring",
  breakSound: "chime",
  volume: 0.85,
  repeatUntilDismissed: false,
  tickingEnabled: false,
};

const SOUND_PREFS_KEY = "lycium-pomodoro-sound-prefs:v1";
let sharedCtx: AudioContext | null = null;
let ambientSource: AudioBufferSourceNode | null = null;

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

export function playAlarmSound(soundId: PomodoroSoundId, volume = 0.85): void {
  const ctx = getAudioContext();
  if (!ctx || volume <= 0) return;
  const now = ctx.currentTime;
  const gainLevel = Math.max(0.08, Math.min(1, volume));

  const tone = (freq: number, startOffset: number, duration: number, type: OscillatorType = "sine", mul = 1) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + startOffset);
    gain.gain.setValueAtTime(0.001, now + startOffset);
    gain.gain.exponentialRampToValueAtTime(Math.min(1, gainLevel * mul), now + startOffset + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.02);
  };

  if (soundId === "ring") {
    // Loud mechanical kitchen timer bell: 16 rapid metallic hammer strikes
    for (let i = 0; i < 16; i += 1) {
      const t = i * 0.065;
      tone(1980, t, 0.1, "triangle", 0.95);
      tone(2970, t, 0.09, "sine", 0.85);
      tone(3960, t, 0.07, "sine", 0.6);
    }
  } else if (soundId === "chime") {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => tone(f, idx * 0.14, 0.9, "sine", 0.95));
  } else if (soundId === "digital") {
    [0, 0.16, 0.32, 0.48, 0.64].forEach((t) => tone(1100, t, 0.11, "square", 0.75));
  } else {
    tone(440, 0, 0.6, "sine", 0.9);
    tone(554.37, 0.18, 0.7, "sine", 0.9);
  }
}

/**
 * Crisp mechanical kitchen-timer escapement tick.
 */
export function playTickSound(volume = 0.85): void {
  const ctx = getAudioContext();
  if (!ctx || volume <= 0) return;
  const now = ctx.currentTime;
  const bufferSize = Math.floor(ctx.sampleRate * 0.022);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i += 1) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.22));
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(2800, now);
  filter.Q.setValueAtTime(2.5, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(Math.max(0.05, Math.min(1, volume)) * 0.8, now);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
}

export function stopAmbientSound(): void {
  try {
    ambientSource?.stop();
  } catch {
    /* Already stopped */
  }
  ambientSource = null;
}

export function startAmbientSound(kind: AmbientSoundKind, volume = 0.6): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  stopAmbientSound();

  const seconds = 3;
  const length = ctx.sampleRate * seconds;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    if (kind === "brown") {
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 3.2;
    } else if (kind === "fireplace") {
      lastOut = (lastOut + 0.04 * white) / 1.04;
      const crackle = Math.random() < 0.0018 ? (Math.random() * 2 - 1) * 0.8 : 0;
      data[i] = lastOut * 2.2 + crackle;
    } else {
      // Rain: soft pink-ish noise
      lastOut = (lastOut + 0.12 * white) / 1.12;
      data[i] = lastOut * 1.4;
    }
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(kind === "brown" ? 240 : kind === "fireplace" ? 950 : 1800, ctx.currentTime);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(Math.max(0.05, Math.min(1, volume)) * 0.45, ctx.currentTime);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start();

  ambientSource = src;
}
