export type FocusMode = "pomodoro" | "flow" | "stopwatch" | "countdown";
export type FocusPhase = "focus" | "short" | "long";
export type FocusTask = { id: string; title: string; done: boolean; estimate: number; completed: number };
export type FocusSession = { id: string; mode: FocusMode; phase: FocusPhase; startedAt: number; endedAt: number; seconds: number; task: string };
export type PomodoroState = {
  mode: FocusMode; phase: FocusPhase; running: boolean; anchor: number; elapsed: number; durations: Record<FocusPhase, number>;
  cycleLength: number; completedInCycle: number; autoStartBreaks: boolean; autoStartFocus: boolean; theme: "Oxford" | "Forest" | "Plum";
  tasks: FocusTask[]; activeTaskId?: string | null; sessions: FocusSession[]; dailyGoal: number; countdownMinutes: number; sound: boolean; notifications: boolean;
};
export const POMODORO_KEY = "lycium-focus-state-v2";
export const DEFAULT_FOCUS_STATE: PomodoroState = {
  mode: "pomodoro", phase: "focus", running: false, anchor: 0, elapsed: 0, durations: { focus: 25, short: 5, long: 15 },
  cycleLength: 4, completedInCycle: 0, autoStartBreaks: false, autoStartFocus: false, theme: "Oxford",
  tasks: [], activeTaskId: null, sessions: [], dailyGoal: 120, countdownMinutes: 25, sound: true, notifications: false,
};
export function focusRemaining(state: PomodoroState, now: number) {
  if (state.mode === "flow" || state.mode === "stopwatch") return Math.max(0, state.elapsed + (state.running ? Math.floor((now - state.anchor) / 1000) : 0));
  const duration = state.mode === "countdown" ? state.countdownMinutes * 60 : state.durations[state.phase] * 60;
  return Math.max(0, duration - state.elapsed - (state.running ? Math.floor((now - state.anchor) / 1000) : 0));
}
export function todayFocusSeconds(sessions: FocusSession[], now: number) {
  const day = new Date(now).toLocaleDateString("en-CA");
  return sessions.filter(session => session.phase === "focus" && new Date(session.endedAt).toLocaleDateString("en-CA") === day).reduce((sum, session) => sum + session.seconds, 0);
}
/** The same selected task drives the visible timer and the session record. */
export function getFocusTask(state: PomodoroState) {
  return state.tasks.find(item => item.id === state.activeTaskId && !item.done) ?? state.tasks.find(item => !item.done);
}

export function completePomodoroState(current: PomodoroState, now: number, sessionId: string): PomodoroState | null {
  if (!current.running || current.mode === "flow" || current.mode === "stopwatch" || focusRemaining(current, now) > 0) return null;
  const duration = current.mode === "countdown" ? current.countdownMinutes * 60 : current.mode === "pomodoro" ? current.durations[current.phase] * 60 : current.elapsed + Math.floor((now - current.anchor) / 1000);
  const task = getFocusTask(current);
  const session: FocusSession = { id: sessionId, mode: current.mode, phase: current.phase, startedAt: now - duration * 1000, endedAt: now, seconds: Math.max(0, duration), task: task?.title ?? "" };
  let next = { ...current, running: false, anchor: 0, elapsed: 0, sessions: [session, ...current.sessions].slice(0, 500), tasks: current.phase === "focus" && task ? current.tasks.map(item => item.id === task.id ? { ...item, completed: item.completed + 1 } : item) : current.tasks };
  if (current.mode === "pomodoro" && current.phase === "focus") {
    const count = current.completedInCycle + 1;
    next = { ...next, completedInCycle: count % current.cycleLength, phase: count % current.cycleLength === 0 ? "long" : "short" };
    if (current.autoStartBreaks) next = { ...next, running: true, anchor: now };
  } else if (current.mode === "pomodoro" && current.phase !== "focus") {
    next = { ...next, phase: "focus" };
    if (current.autoStartFocus) next = { ...next, running: true, anchor: now };
  }
  return next;
}
function read(): PomodoroState {
  try { const value = JSON.parse(localStorage.getItem(POMODORO_KEY) || "null") as Partial<PomodoroState> | null; return value ? { ...DEFAULT_FOCUS_STATE, ...value, durations: { ...DEFAULT_FOCUS_STATE.durations, ...value.durations }, tasks: value.tasks ?? [], sessions: value.sessions ?? [] } : DEFAULT_FOCUS_STATE; }
  catch { return DEFAULT_FOCUS_STATE; }
}
let state = DEFAULT_FOCUS_STATE;
let initialized = false;
const listeners = new Set<() => void>();
function initialize() { if (initialized || typeof window === "undefined") return; initialized = true; state = read(); window.addEventListener("storage", event => { if (event.key === POMODORO_KEY) { state = read(); listeners.forEach(listener => listener()); } }); }
export function getPomodoroSnapshot() { initialize(); return state; }
export function subscribePomodoro(listener: () => void) { initialize(); listeners.add(listener); return () => listeners.delete(listener); }
export function updatePomodoro(update: (current: PomodoroState) => PomodoroState) {
  initialize(); const next = update(state); if (next === state) return state; state = next; if (typeof window !== "undefined") { try { localStorage.setItem(POMODORO_KEY, JSON.stringify(state)); } catch { /* Timer still works for this tab when storage is unavailable. */ } listeners.forEach(listener => listener()); }
  return state;
}
export function completePomodoroPhase(now: number): PomodoroState {
  const previous = state;
  const nextState = updatePomodoro(current => completePomodoroState(current, now, `${now}-${current.mode}-${current.phase}`) ?? current);
  if (previous.running && previous.mode !== "flow" && previous.mode !== "stopwatch" && focusRemaining(previous, now) === 0 && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("lycium:focus-complete", { detail: { sound: nextState.sound, notifications: nextState.notifications, phase: previous.phase } }));
  }
  return nextState;
}
