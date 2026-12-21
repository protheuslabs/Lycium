"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AlarmClock, AudioLines, BarChart3, Check, CloudRain, Coffee, Droplets, Eye, EyeOff, Flame, Headphones, ListTodo, Maximize2, Minimize2, Palette, Pause, Play, RotateCcw, Settings2, SkipForward, Timer, Trees, Volume2, VolumeX, Waves, Wind, Zap } from "lucide-react";
import "./pomodoro.css";
import { completePomodoroPhase, DEFAULT_FOCUS_STATE, focusRemaining, getPomodoroSnapshot, subscribePomodoro, todayFocusSeconds, updatePomodoro } from "./pomodoroStore";
import type { FocusMode, FocusPhase, PomodoroState } from "./pomodoroStore";
import { AMBIENT_NOISE_COLORS, generateAmbientNoise, saveAmbientPreset, setAmbientLevel, stopAmbientMix } from "./ambientSoundModel";
import { DATAMIND_EMBED_ORIGIN, parseDataMindStateMessage, isStudyRadioCommandRequest, readStudyRadioAmbientLevels, STUDY_RADIO_AMBIENT_KEY, STUDY_RADIO_COMMAND_EVENT, STUDY_RADIO_FAVORITE_KEY, STUDY_RADIO_OPEN_EVENT, STUDY_RADIO_STATE_EVENT } from "./studyRadioModel";
import type { StudyRadioPlaybackState } from "./studyRadioModel";
import { DEFAULT_SOUND_PREFS, loadSoundPrefs, playAlarmSound, playTickSound, saveSoundPrefs, startAmbientSound, stopAmbientSound, type AmbientSoundKind, type PomodoroSoundId, type PomodoroSoundPrefs } from "./pomodoroSounds";
import "./studyRadio.css";

function useFocusState() {
  const state = useSyncExternalStore(subscribePomodoro, getPomodoroSnapshot, () => DEFAULT_FOCUS_STATE);
  const [now, setNow] = useState(0);
  useEffect(() => { const tick = () => { const time = Date.now(); setNow(time); completePomodoroPhase(time); }; tick(); const id = window.setInterval(tick, 500); return () => window.clearInterval(id); }, []);
  return { state, now };
}
const update = (patch: Partial<PomodoroState>) => updatePomodoro(current => ({ ...current, ...patch }));
const clock = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2,"0")}:${String(seconds % 60).padStart(2,"0")}`;
const phaseName = (phase: FocusPhase) => phase === "focus" ? "Focus" : phase === "short" ? "Short break" : "Long break";
let focusSoundContext: AudioContext | null = null;
export function PomodoroTimerUtility() {
  const { state, now } = useFocusState();
  const [panel, setPanel] = useState<"none" | "settings" | "appearance" | "stats">("none");
  const [minimal, setMinimal] = useState(false);
  const [clockStyle, setClockStyle] = useState<"digital" | "flip">("digital");
  const [soundPrefs, setSoundPrefs] = useState<PomodoroSoundPrefs>(DEFAULT_SOUND_PREFS);
  useEffect(() => { setSoundPrefs(loadSoundPrefs()); }, []);
  const updateSoundPrefs = (patch: Partial<PomodoroSoundPrefs>) => {
    setSoundPrefs(curr => { const next = { ...curr, ...patch }; saveSoundPrefs(next); return next; });
  };
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const appRef=useRef<HTMLElement>(null);
  const [fullscreen,setFullscreen]=useState(false);
  useEffect(()=>{const sync=()=>setFullscreen(document.fullscreenElement===appRef.current);const escape=(event:KeyboardEvent)=>{if(event.key==="Escape"&&document.fullscreenElement===appRef.current)void document.exitFullscreen();};document.addEventListener("fullscreenchange",sync);document.addEventListener("keydown",escape);return()=>{document.removeEventListener("fullscreenchange",sync);document.removeEventListener("keydown",escape);};},[]);
  const remaining = focusRemaining(state, now);
  const modeLabel = state.mode === "pomodoro" ? phaseName(state.phase) : state.mode === "flow" ? "Flowmodoro" : state.mode === "stopwatch" ? "Stopwatch" : "Countdown";
  useEffect(() => {
    if (!state.running || !soundPrefs.tickingEnabled) return;
    const id = window.setInterval(() => playTickSound(soundPrefs.volume), 1000);
    return () => window.clearInterval(id);
  }, [state.running, soundPrefs.tickingEnabled, soundPrefs.volume]);
  useEffect(() => {
    if (!state.running) return;
    const prev = document.title;
    document.title = `${clock(remaining)} · ${modeLabel} — Lycium`;
    return () => { document.title = prev; };
  }, [state.running, remaining, modeLabel]);
  const activeTask = state.tasks.find(item => item.id === activeTaskId && !item.done) ?? state.tasks.find(item => !item.done);
  const todayMin = Math.floor(todayFocusSeconds(state.sessions, now) / 60);
  const goalPct = Math.min(100, Math.round((todayMin / Math.max(1, state.dailyGoal)) * 100));
  const totalPhaseSec = state.mode === "pomodoro" ? state.durations[state.phase] * 60 : state.mode === "countdown" ? state.countdownMinutes * 60 : 0;
  const ringProgress = totalPhaseSec > 0 ? Math.max(0, Math.min(1, remaining / totalPhaseSec)) : 1;
  const [activeAudio, setActiveAudio] = useState<string | null>(null);
  const toggleFocusAudio = (kind: string) => {
    if (activeAudio === kind) {
      stopAmbientSound();
      setActiveAudio(null);
      return;
    }
    window.dispatchEvent(new Event("lycium:focus-audio-unlock"));
    if (kind === "radio") {
      stopAmbientSound();
      window.dispatchEvent(new Event("lycium:radio-open"));
    } else {
      startAmbientSound(kind as AmbientSoundKind, soundPrefs.volume);
    }
    setActiveAudio(kind);
  };
  const toggle = () => {
    const now=Date.now();
    if(!state.running){
      if(state.sound && !soundPrefs.tickingEnabled){
        window.dispatchEvent(new Event("lycium:focus-audio-unlock"));
        [0, 1000, 2000, 3000].forEach((delay, idx) => {
          const factor = [1, 0.7, 0.45, 0.25][idx] ?? 0.25;
          window.setTimeout(() => playTickSound(soundPrefs.volume * factor), delay);
        });
      }
      update({running:true,anchor:now});
      return;
    }
    const elapsed=state.elapsed+Math.floor((now-state.anchor)/1000);
    if(state.mode==="flow"||state.mode==="stopwatch"){
      const task=state.tasks.find(item=>!item.done);
      const session={id:`${now}-${elapsed}`,mode:state.mode,phase:"focus" as const,startedAt:now-elapsed*1000,endedAt:now,seconds:elapsed,task:task?.title??""};
      update({running:false,elapsed:0,anchor:0,sessions:[session,...state.sessions].slice(0,500)});
    }else update({running:false,elapsed,anchor:0});
  };
  const reset = () => update({ running: false, elapsed: 0, anchor: 0 });
  const selectMode = (mode: FocusMode) => update({ mode, phase: "focus", running: false, elapsed: 0, anchor: 0 });
  const skip = () => update({ phase: state.phase === "focus" ? (state.completedInCycle + 1) % state.cycleLength === 0 ? "long" : "short" : "focus", running: false, elapsed: 0, anchor: 0 });
  const addTask = () => { const title = draft.trim(); if (!title) return; update({ tasks: [...state.tasks, { id: `${Date.now()}`, title, done: false, estimate: 1, completed: 0 }] }); setDraft(""); };
  const setDuration = (phase: FocusPhase, value: number) => update({ durations: { ...state.durations, [phase]: Math.min(180, Math.max(1, value || 1)) } });
  return <section ref={appRef} className={`pomodoro-flagship theme-${state.theme.toLowerCase()}${fullscreen?" is-immersive":""}`} aria-label="Focus timer">
    <header className="pomo-topbar">
      <span className="pomo-brand"><Timer size={16}/> Focus</span>
      <div className="pomo-top-actions">
        <button type="button" className="pomo-icon-btn" aria-label="Session statistics" aria-pressed={panel==="stats"} title="Statistics" onClick={()=>setPanel(p=>p==="stats"?"none":"stats")}><BarChart3 size={15}/></button>
        <button type="button" className="pomo-icon-btn" aria-label="Appearance" aria-pressed={panel==="appearance"} title="Appearance" onClick={()=>setPanel(p=>p==="appearance"?"none":"appearance")}><Palette size={15}/></button>
        <button type="button" className="pomo-icon-btn" aria-label="Timer settings" aria-pressed={panel==="settings"} title="Settings" onClick={()=>setPanel(p=>p==="settings"?"none":"settings")}><Settings2 size={15}/></button>
        <button type="button" className="pomo-icon-btn" aria-label={minimal?"Show tasks":"Minimal focus mode"} aria-pressed={minimal} title={minimal?"Show tasks":"Minimal focus mode"} onClick={()=>setMinimal(v=>!v)}>{minimal?<Eye size={15}/>:<EyeOff size={15}/>}</button>
        <button type="button" className="pomo-icon-btn" aria-label={fullscreen?"Exit immersive focus":"Enter immersive focus"} title={fullscreen?"Exit immersive focus":"Enter immersive focus"} onClick={()=>{if(!document.fullscreenElement)void appRef.current?.requestFullscreen();else void document.exitFullscreen();}}>{fullscreen?<Minimize2 size={15}/>:<Maximize2 size={15}/>}</button>
      </div>
    </header>
    <div className={`pomo-workspace-grid ${!minimal ? "has-sidebar" : ""}`}>
      <div className="pomo-hero">
        {state.mode==="pomodoro"&&<div className="pomo-phase-pills" role="group" aria-label="Session type">{(["focus","short","long"] as const).map(phase=><button type="button" key={phase} aria-pressed={state.phase===phase} onClick={()=>update({phase,running:false,elapsed:0,anchor:0})}>{phaseName(phase)}</button>)}</div>}
        <div className="pomo-ring-wrap">
          <svg className="pomo-ring-svg" viewBox="0 0 220 220" aria-hidden="true">
            <circle cx="110" cy="110" r="100" fill="none" stroke="var(--pomo-surface)" strokeWidth="5" />
            <circle cx="110" cy="110" r="100" fill="none" stroke="var(--pomo-accent)" strokeWidth="5" strokeLinecap="round" strokeDasharray={628.3} strokeDashoffset={628.3 * (1 - ringProgress)} transform="rotate(-90 110 110)" />
          </svg>
          <div className="pomo-ring-inner">
            <div className="pomo-kicker">{state.mode==="pomodoro"?(state.phase==="focus"?"FOCUS SESSION":"TAKE A BREAK"):modeLabel}</div>
            <div className={`pomo-clock ${clockStyle==="flip"?"style-flip":""}`} role="timer" aria-label={`${clock(remaining)} ${state.mode==="flow"||state.mode==="stopwatch"?"elapsed":"remaining"}`}>{clock(remaining)}</div>
            {state.mode === "pomodoro" && <div className="pomo-session-sub">{state.completedInCycle+1} of {state.cycleLength}</div>}
          </div>
        </div>
        {state.mode === "countdown" && <label className="focus-countdown-length">Minutes<input type="number" min="1" max="180" value={state.countdownMinutes} onChange={event=>update({countdownMinutes:Math.min(180,Math.max(1,Number(event.target.value)||1))})}/></label>}
        <div className="pomo-controls"><button type="button" className="pomo-icon-btn" aria-label="Reset timer" onClick={reset}><RotateCcw size={16}/></button><button className="pomo-primary-btn" type="button" onClick={toggle}>{state.running?<><Pause size={16}/> Pause</>:<><Play size={16} fill="currentColor"/> Start focus</>}</button>{state.mode==="pomodoro"&&<button type="button" className="pomo-icon-btn" aria-label="Skip timer phase" onClick={skip}><SkipForward size={16}/></button>}</div>
        <div className="pomo-current-task"><span>CURRENT TASK</span><strong>{activeTask?.title??"Choose a task to focus on"}</strong></div>
      </div>
      {!minimal&&<aside className="pomo-sidebar" aria-label="Tasks and daily goal"><div className="pomo-tasks-section"><div className="pomo-tasks-header"><span><ListTodo size={15}/> Today&apos;s tasks</span><span>{state.tasks.length}</span></div>{state.tasks.map(task=><div className={`pomo-task-row ${activeTask?.id===task.id?"is-active":""}`} key={task.id}><button type="button" className="pomo-icon-btn" aria-label={`${task.done?"Reopen":"Complete"} ${task.title}`} onClick={()=>update({tasks:state.tasks.map(item=>item.id===task.id?{...item,done:!item.done}:item)})}>{task.done?<Check size={14}/>:<span style={{width:12,height:12,borderRadius:"50%",border:"1.5px solid currentColor",display:"inline-block"}}/>}</button><button type="button" className={`pomo-task-title ${task.done?"is-done":""}`} onClick={()=>setActiveTaskId(task.id)}>{task.title}</button><small>{task.completed} / {task.estimate}</small><button type="button" className="pomo-icon-btn" aria-label={`Increase sessions for ${task.title}`} onClick={()=>update({tasks:state.tasks.map(item=>item.id===task.id?{...item,estimate:item.estimate+1}:item)})}>+</button><button type="button" className="pomo-icon-btn" aria-label={`Remove ${task.title}`} onClick={()=>update({tasks:state.tasks.filter(item=>item.id!==task.id)})}>×</button></div>)}<form className="pomodoro-add-task" onSubmit={event=>{event.preventDefault();addTask();}}><input aria-label="New task" placeholder="Add a task for this focus session" value={draft} onChange={event=>setDraft(event.target.value)}/><button type="submit">＋ Add task</button></form></div><div className="pomo-goal-bar"><div style={{display:"flex",justifyContent:"space-between"}}><span>Daily focus goal</span><span>{todayMin} / {state.dailyGoal} min</span></div><div className="pomo-goal-track"><span style={{width:`${goalPct}%`}}/></div></div></aside>}
    </div>
    {panel!=="none"&&<div className="tool-help-backdrop" role="dialog" aria-modal="true" onClick={e=>{if(e.target===e.currentTarget)setPanel("none");}}><div className="tool-help-dialog"><button type="button" className="tool-help-close" aria-label="Close panel" onClick={()=>setPanel("none")}>×</button>
    {panel==="appearance"&&<div role="region" aria-label="Appearance"><strong style={{fontSize:"0.95rem"}}>Appearance</strong><div className="pomo-theme-grid">{(["Midnight","Forest","Parchment","Plum","Minimal","OLED"] as const).map(t=><button key={t} type="button" className="pomo-theme-swatch" aria-pressed={state.theme===t||(t==="Midnight"&&state.theme==="Oxford")} onClick={()=>update({theme:t as PomodoroState["theme"]})}><span className="pomo-theme-dot" style={{background:t==="Forest"?"#1b4332":t==="Parchment"?"#efe4ce":t==="Plum"?"#4c1d95":t==="Minimal"?"#f1f5f9":t==="OLED"?"#000000":"#1e3a5f"}}/>{t}</button>)}</div><div className="pomo-phase-pills" style={{marginTop:"0.85rem",marginBottom:0}}><button type="button" aria-pressed={clockStyle==="digital"} onClick={()=>setClockStyle("digital")}>Digital</button><button type="button" aria-pressed={clockStyle==="flip"} onClick={()=>setClockStyle("flip")}>Flip clock</button></div></div>}
    {panel==="stats"&&<div role="region" aria-label="Focus statistics"><div className="pomodoro-stats"><div><span>Focused today</span><strong>{todayMin} / {state.dailyGoal} min</strong></div><div><span>Completed sessions</span><strong>{state.sessions.filter(item=>item.phase==="focus").length}</strong></div><div><span><AlarmClock size={13}/> Est. finish</span><strong>{state.running&&now&&state.mode!=="flow"&&state.mode!=="stopwatch"?new Date(now+remaining*1000).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"}):"—"}</strong></div></div>{state.sessions.length>0&&<ul style={{margin:"0.75rem 0 0",paddingLeft:18,fontSize:"0.82rem"}}>{state.sessions.slice(0,6).map(item=><li key={item.id}>{new Date(item.endedAt).toLocaleString([], {weekday:"short",hour:"numeric",minute:"2-digit"})} · {item.task||"Focus"} — <strong>{Math.round(item.seconds/60)} min</strong></li>)}</ul>}</div>}
    {panel==="settings"&&<div className="pomodoro-settings"><h3>Focus settings</h3><div className="pomo-phase-pills" role="group" aria-label="Timer mode" style={{marginBottom:"0.75rem"}}>{(["pomodoro","flow","stopwatch","countdown"] as const).map(m=><button key={m} type="button" aria-pressed={state.mode===m} onClick={()=>selectMode(m)}>{m==="pomodoro"?"Pomodoro":m==="flow"?"Flow":m==="stopwatch"?"Stopwatch":"Countdown"}</button>)}</div>{(["focus","short","long"] as const).map(item=><label key={item}>{phaseName(item)} (min)<input type="number" min="1" max="180" value={state.durations[item]} onChange={event=>setDuration(item,Number(event.target.value))}/></label>)}<label>Sessions per cycle<input type="number" min="2" max="12" value={state.cycleLength} onChange={event=>update({cycleLength:Math.min(12,Math.max(2,Number(event.target.value)||2)),completedInCycle:0})}/></label><label>Daily focus goal (min)<input type="number" min="1" value={state.dailyGoal} onChange={event=>update({dailyGoal:Math.max(1,Number(event.target.value)||1)})}/></label><label className="focus-setting-check"><input type="checkbox" checked={state.autoStartBreaks} onChange={event=>update({autoStartBreaks:event.target.checked})}/> Auto start breaks</label><label className="focus-setting-check"><input type="checkbox" checked={state.autoStartFocus} onChange={event=>update({autoStartFocus:event.target.checked})}/> Auto start focus</label><label className="focus-setting-check"><input type="checkbox" checked={state.sound} onChange={event=>update({sound:event.target.checked})}/> Completion sound</label><label>Focus sound<span style={{display:"inline-flex",gap:6}}><select value={soundPrefs.focusSound} onChange={e=>updateSoundPrefs({focusSound:e.target.value as PomodoroSoundId})}><option value="chime">Gentle Chime</option><option value="ring">Classic Ring</option><option value="digital">Digital Alarm</option><option value="soft">Soft Tone</option></select><button type="button" className="utility-chip" onClick={()=>playAlarmSound(soundPrefs.focusSound,soundPrefs.volume)}>Preview</button></span></label><label>Break sound<span style={{display:"inline-flex",gap:6}}><select value={soundPrefs.breakSound} onChange={e=>updateSoundPrefs({breakSound:e.target.value as PomodoroSoundId})}><option value="chime">Gentle Chime</option><option value="ring">Classic Ring</option><option value="digital">Digital Alarm</option><option value="soft">Soft Tone</option></select><button type="button" className="utility-chip" onClick={()=>playAlarmSound(soundPrefs.breakSound,soundPrefs.volume)}>Preview</button></span></label><label>Alarm volume ({Math.round(soundPrefs.volume*100)}%)<input type="range" min="0" max="1" step="0.05" value={soundPrefs.volume} onChange={e=>updateSoundPrefs({volume:Number(e.target.value)})}/></label><label className="focus-setting-check"><input type="checkbox" checked={soundPrefs.repeatUntilDismissed} onChange={e=>updateSoundPrefs({repeatUntilDismissed:e.target.checked})}/> Repeat alarm until dismissed</label><label className="focus-setting-check"><input type="checkbox" checked={soundPrefs.tickingEnabled} onChange={e=>updateSoundPrefs({tickingEnabled:e.target.checked})}/> Ticking sound</label><label className="focus-setting-check"><input type="checkbox" checked={state.notifications} onChange={event=>{update({notifications:event.target.checked});if(event.target.checked&&"Notification" in window&&Notification.permission==="default")void Notification.requestPermission();}}/> Notifications</label></div>}
    </div></div>}
    {!minimal&&<div className="pomo-audio-bar" role="region" aria-label="Focus audio"><div className="pomo-audio-header"><span><Headphones size={15}/> Focus audio</span>{activeAudio&&<button type="button" className="pomo-icon-btn" aria-label="Mute focus audio" onClick={()=>toggleFocusAudio(activeAudio)}><VolumeX size={14}/></button>}</div><div className="pomo-audio-grid"><button type="button" className="pomo-audio-tile" aria-pressed={activeAudio==="radio"} onClick={()=>toggleFocusAudio("radio")}><AudioLines size={16}/><span>Lo-fi radio</span></button><button type="button" className="pomo-audio-tile" aria-pressed={activeAudio==="rain"} onClick={()=>toggleFocusAudio("rain")}><CloudRain size={16}/><span>Rain</span></button><button type="button" className="pomo-audio-tile" aria-pressed={activeAudio==="fireplace"} onClick={()=>toggleFocusAudio("fireplace")}><Flame size={16}/><span>Fireplace</span></button><button type="button" className="pomo-audio-tile" aria-pressed={activeAudio==="brown"} onClick={()=>toggleFocusAudio("brown")}><Waves size={16}/><span>Brown noise</span></button></div></div>}
  </section>;
}

export function StudyRadioUtility() {
  const [radioState, setRadioState] = useState<StudyRadioPlaybackState>({ playing: false, muted: false, volume: 0.5, title: "Live station" });
  const [favorite, setFavorite] = useState(false);
  const [ambient, setAmbient] = useState({ Rain: 0, Fireplace: 0, "Brown noise": 0 });

  // Hydrate device-local preferences after the same default state renders on the server.
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFavorite(localStorage.getItem(STUDY_RADIO_FAVORITE_KEY) === "true");
      setAmbient(readStudyRadioAmbientLevels(localStorage.getItem(STUDY_RADIO_AMBIENT_KEY)));
    } catch { /* The controls still work when browser storage is unavailable. */ }
    const onState = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      if (!detail || typeof detail !== "object") return;
      const state = detail as Partial<StudyRadioPlaybackState>;
      if (typeof state.playing === "boolean" && typeof state.muted === "boolean" && typeof state.volume === "number" && typeof state.title === "string") {
        setRadioState(state as StudyRadioPlaybackState);
      }
    };
    window.addEventListener(STUDY_RADIO_STATE_EVENT, onState);
    return () => window.removeEventListener(STUDY_RADIO_STATE_EVENT, onState);
  }, []);

  const togglePlay = () => {
    if (radioState.playing) {
      window.dispatchEvent(new CustomEvent(STUDY_RADIO_COMMAND_EVENT, { detail: { command: "stop" } }));
      return;
    }
    window.dispatchEvent(new Event(STUDY_RADIO_OPEN_EVENT));
    window.dispatchEvent(new CustomEvent(STUDY_RADIO_COMMAND_EVENT, { detail: { command: "play" } }));
  };
  const setAmbientLevel = (name: keyof typeof ambient, level: number) => {
    const next = { ...ambient, [name]: Math.min(100, Math.max(0, Math.round(level))) };
    setAmbient(next);
    let mix: Record<string, number> = next;
    try {
      const saved = JSON.parse(localStorage.getItem(STUDY_RADIO_AMBIENT_KEY) || "{}") as Record<string, number>;
      mix = { ...saved, ...next };
      localStorage.setItem(STUDY_RADIO_AMBIENT_KEY, JSON.stringify(mix));
    } catch { /* Local playback remains available without storage. */ }
    window.dispatchEvent(new CustomEvent("lycium:ambient-levels", { detail: mix }));
  };

  return (
    <div className="study-radio-app">
      <div className="sr-hero">
        <div className="sr-artwork" aria-hidden="true">
          <Headphones size={56} />
        </div>
        <div className="sr-hero-info">
          <span className="sr-live-badge" role="status">
            <span className="sr-live-dot" /> {radioState.playing ? "LIVE RADIO" : "READY"}
          </span>
          <h2>Deep Focus</h2>
          <p className="sr-subtitle">Lo-fi &amp; ambient study beats</p>
          <span className="sr-attribution">Powered by <a href="https://datamind.fm/" target="_blank" rel="noreferrer">DataMind FM</a></span>

          <div className="sr-now-playing">
            <span className="sr-now-label">NOW PLAYING</span>
            <strong>{radioState.playing ? (radioState.title || "DataMind FM — Live Study Stream") : "Press play to start listening"}</strong>
            <div className="sr-transport">
              <button type="button" className="sr-play-btn" aria-label={radioState.playing ? "Stop radio" : "Play radio"} onClick={togglePlay}>
                {radioState.playing ? <Pause size={18} /> : <Play size={18} fill="currentColor" />}
              </button>
              <button type="button" className="utility-chip" aria-pressed={favorite} onClick={() => setFavorite(value => {
                const next = !value;
                try { localStorage.setItem(STUDY_RADIO_FAVORITE_KEY, String(next)); } catch { /* Favorite is still reflected for this session. */ }
                return next;
              })}>
                {favorite ? "♥ Favorited" : "♡ Favorite"}
              </button>
              <Volume2 size={16} />
              <input
                type="range"
                aria-label="Radio volume"
                className="sr-volume-slider"
                min={0}
                max={1}
                step="0.05"
                value={radioState.volume}
                onChange={(e) => window.dispatchEvent(new CustomEvent(STUDY_RADIO_COMMAND_EVENT, { detail: { command: "setVolume", value: Number(e.target.value) } }))}
              />
            </div>
          </div>
        </div>
      </div>

      <section aria-label="Explore stations">
        <div className="sr-section-head">
          <h3>Explore stations</h3>
        </div>
        <div className="sr-stations-grid">
          <button type="button" className="sr-station-card" aria-pressed={radioState.playing} onClick={togglePlay}>
            <strong>DataMind FM — Deep Focus</strong>
            <small>Lo-fi &amp; cinematic beats</small>
          </button>
        </div>
      </section>

      <section aria-label="Ambient mixer">
        <div className="sr-section-head">
          <h3>Ambient mixer</h3>
        </div>
        <div className="sr-ambient-list">
          <label className="sr-ambient-row">
            <span><CloudRain size={14} /> Rain</span>
            <input type="range" min={0} max={100} value={ambient.Rain} onChange={(e) => setAmbientLevel("Rain", Number(e.target.value))} />
            <span>{ambient.Rain}%</span>
          </label>
          <label className="sr-ambient-row">
            <span><Flame size={14} /> Fireplace</span>
            <input type="range" min={0} max={100} value={ambient.Fireplace} onChange={(e) => setAmbientLevel("Fireplace", Number(e.target.value))} />
            <span>{ambient.Fireplace}%</span>
          </label>
          <label className="sr-ambient-row">
            <span><Waves size={14} /> Brown noise</span>
            <input type="range" min={0} max={100} value={ambient["Brown noise"]} onChange={(e) => setAmbientLevel("Brown noise", Number(e.target.value))} />
            <span>{ambient["Brown noise"]}%</span>
          </label>
        </div>
      </section>
    </div>
  );
}

const AMBIENT_SOUNDS = [
  {name:"Rain",icon:CloudRain},{name:"Thunder",icon:Zap},{name:"Fireplace",icon:Flame},
  {name:"Forest",icon:Trees},{name:"Ocean",icon:Waves},{name:"Café",icon:Coffee},
  {name:"White noise",icon:AudioLines},{name:"Pink noise",icon:Wind},{name:"Brown noise",icon:Droplets},
];
export function AmbientSoundUtility() {
  const [levels,setLevels]=useState<Record<string,number>>({});
  const [presets,setPresets]=useState<Record<string,Record<string,number>>>({}),[presetName,setPresetName]=useState("");
  // Hydrate optional browser-local settings after the server rendered the same empty state.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(()=>{try{setLevels(JSON.parse(localStorage.getItem("lycium-ambient-levels")||"{}"));setPresets(JSON.parse(localStorage.getItem("lycium-ambient-presets")||"{}"));}catch{/* Storage may be disabled; keep defaults. */}},[]);
  const setLevel=(name:string,value:number)=>{const next=setAmbientLevel(levels,name,value);setLevels(next);try{localStorage.setItem("lycium-ambient-levels",JSON.stringify(next));}catch{/* Local control remains usable. */}window.dispatchEvent(new CustomEvent("lycium:ambient-levels",{detail:next}));};
  const apply=(next:Record<string,number>)=>{setLevels(next);try{localStorage.setItem("lycium-ambient-levels",JSON.stringify(next));}catch{/* Browser storage is optional. */}window.dispatchEvent(new CustomEvent("lycium:ambient-levels",{detail:next}));};
  const save=()=>{const next=saveAmbientPreset(presets,presetName,levels);if(next===presets)return;setPresets(next);try{localStorage.setItem("lycium-ambient-presets",JSON.stringify(next));}catch{/* Browser storage is optional. */}setPresetName("");};
  const stopAll=()=>apply(stopAmbientMix(levels));
  return <section className="ambient-mixer" aria-labelledby="ambient-mixer-title"><h3 id="ambient-mixer-title">Ambient sound mixer</h3><p>Mix gentle, generated sound textures. Select a sound or adjust its level.</p><div className="ambient-presets"><select aria-label="Saved sound presets" value="" onChange={event=>{const preset=presets[event.target.value];if(preset)apply(preset);}}><option value="">Load a saved preset</option>{Object.keys(presets).map(name=><option key={name}>{name}</option>)}</select><input aria-label="Preset name" placeholder="Preset name" value={presetName} onChange={event=>setPresetName(event.target.value)}/><button type="button" onClick={save} disabled={!presetName.trim()}>Save</button></div><div className="ambient-sound-grid">{AMBIENT_SOUNDS.map(({name,icon:Icon})=><div className={`ambient-sound-tile${(levels[name]||0)>0?" is-active":""}`} key={name}><button type="button" className="ambient-sound-toggle" aria-label={`${(levels[name]||0)>0?"Turn off":"Turn on"} ${name}`} aria-pressed={(levels[name]||0)>0} onClick={()=>setLevel(name,(levels[name]||0)>0?0:35)}><Icon size={19}/><span>{name}</span></button><label><span className="sr-only">{name} volume</span><input aria-label={`${name} volume`} type="range" min="0" max="100" value={levels[name]||0} onChange={event=>setLevel(name,Number(event.target.value))}/><output>{levels[name]||0}%</output></label></div>)}</div><button type="button" className="ambient-stop-all" onClick={stopAll}>Stop all sounds</button><small>Sounds are generated in your browser; no audio is downloaded or streamed.</small></section>;
}

export function ProductivityAudioHost() {
  const [radio,setRadio]=useState(false),[radioState,setRadioState]=useState<StudyRadioPlaybackState>({playing:false,muted:false,volume:.5,title:"Live station"});
  const radioFrame=useRef<HTMLIFrameElement>(null);
  const radioStateRef=useRef(radioState);
  const radioReadyRef=useRef(false);
  const pendingCommandRef=useRef<{command:string;value?:number}|null>(null);
  const publishRadioState=(next:StudyRadioPlaybackState)=>{
    radioStateRef.current=next;
    setRadioState(next);
    window.dispatchEvent(new CustomEvent(STUDY_RADIO_STATE_EVENT,{detail:next}));
  };
  const radioCommand=(command:string,value?:number)=>{
    if(!radioReadyRef.current||!radioFrame.current?.contentWindow){pendingCommandRef.current={command,value};return;}
    radioFrame.current.contentWindow.postMessage({type:"dmfm:command",command,value},DATAMIND_EMBED_ORIGIN);
    if(command==="mute"||command==="unmute"||command==="setVolume"){
      publishRadioState({...radioStateRef.current,...(command==="mute"||command==="unmute"?{muted:command==="mute"}:{volume:value??radioStateRef.current.volume})});
    }
  };
  const radioCommandRef=useRef(radioCommand);
  radioCommandRef.current=radioCommand;
  const onRadioFrameLoad=()=>{
    radioReadyRef.current=true;
    const pending=pendingCommandRef.current;
    pendingCommandRef.current=null;
    if(pending)radioCommandRef.current(pending.command,pending.value);
  };
  useEffect(()=>{const unlock=()=>{focusSoundContext??=new AudioContext();void focusSoundContext.resume();};window.addEventListener("lycium:focus-audio-unlock",unlock);return()=>window.removeEventListener("lycium:focus-audio-unlock",unlock);},[]);
  useEffect(()=>{
    let context:AudioContext|null=null;
    let sources:AudioBufferSourceNode[]=[];
    let nodes:AudioNode[]=[];
    let restoreRadioAfterNarration=false;
    const stopMix=()=>{sources.forEach(source=>{try{source.stop();}catch{/* Browser storage is optional. */}});nodes.forEach(node=>node.disconnect());sources=[];nodes=[];};
    const open=()=>{if(!radioFrame.current?.contentWindow)radioReadyRef.current=false;setRadio(true);};
    const command=(event:Event)=>{const request=(event as CustomEvent<unknown>).detail;if(isStudyRadioCommandRequest(request))radioCommandRef.current(request.command,request.value);};
    const change=(event:Event)=>{
      const mix=(event as CustomEvent<Record<string,number>>).detail;
      if(!mix||typeof mix!=="object")return;
      stopMix();
      if(!Object.values(mix).some(level=>level>0)){if(context)void context.suspend();return;}
      context??=new AudioContext();void context.resume();
      const bands:{name:string;frequency:number;type:BiquadFilterType}[]=[{name:"Rain",frequency:1400,type:"lowpass"},{name:"Thunder",frequency:120,type:"lowpass"},{name:"Fireplace",frequency:480,type:"lowpass"},{name:"Forest",frequency:2400,type:"lowpass"},{name:"Ocean",frequency:300,type:"lowpass"},{name:"Café",frequency:900,type:"bandpass"},{name:"White noise",frequency:8000,type:"lowpass"},{name:"Pink noise",frequency:1200,type:"lowpass"},{name:"Brown noise",frequency:250,type:"lowpass"}];
      for(const {name,frequency,type} of bands){const volume=mix[name]||0;if(volume<=0)continue;const source=context.createBufferSource();const buffer=context.createBuffer(1,context.sampleRate*2,context.sampleRate);buffer.getChannelData(0).set(generateAmbientNoise(AMBIENT_NOISE_COLORS[name]||"white",buffer.length));source.buffer=buffer;source.loop=true;const filter=context.createBiquadFilter();filter.type=type;filter.frequency.value=frequency;const gain=context.createGain();gain.gain.value=volume/100*.13;source.connect(filter);filter.connect(gain);gain.connect(context.destination);source.start();sources.push(source);nodes.push(source,filter,gain);}
    };
    const message=(event:MessageEvent)=>{const next=parseDataMindStateMessage(event.origin,event.source,radioFrame.current?.contentWindow,event.data);if(next)publishRadioState(next);};
    const narration=(event:Event)=>{const active=Boolean((event as CustomEvent<{active:boolean}>).detail?.active);if(active){restoreRadioAfterNarration=radioStateRef.current.playing&&!radioStateRef.current.muted;if(restoreRadioAfterNarration)radioCommandRef.current("mute");}else if(restoreRadioAfterNarration){radioCommandRef.current("unmute");restoreRadioAfterNarration=false;}};
    const complete=(event:Event)=>{const detail=(event as CustomEvent<{sound:boolean;notifications:boolean;phase:string}>).detail;if(detail.sound){try{const soundContext=focusSoundContext??=new AudioContext();const oscillator=soundContext.createOscillator(),gain=soundContext.createGain();oscillator.frequency.value=detail.phase==="focus"?880:660;gain.gain.setValueAtTime(.0001,soundContext.currentTime);gain.gain.exponentialRampToValueAtTime(.08,soundContext.currentTime+.025);gain.gain.exponentialRampToValueAtTime(.0001,soundContext.currentTime+.45);oscillator.connect(gain);gain.connect(soundContext.destination);oscillator.start();oscillator.stop(soundContext.currentTime+.46);}catch{/* Sound may be blocked by browser policy. */}}if(detail.notifications&&"Notification" in window&&Notification.permission==="granted")new Notification("Focus session complete",{body:detail.phase==="focus"?"Time for a break.":"Ready to focus again?"});};
    window.addEventListener(STUDY_RADIO_OPEN_EVENT,open);window.addEventListener(STUDY_RADIO_COMMAND_EVENT,command);window.addEventListener("lycium:ambient-levels",change);window.addEventListener("lycium:focus-complete",complete);window.addEventListener("lycium:narration-state",narration);window.addEventListener("message",message);
    return()=>{window.removeEventListener(STUDY_RADIO_OPEN_EVENT,open);window.removeEventListener(STUDY_RADIO_COMMAND_EVENT,command);window.removeEventListener("lycium:ambient-levels",change);window.removeEventListener("lycium:focus-complete",complete);window.removeEventListener("lycium:narration-state",narration);window.removeEventListener("message",message);stopMix();if(context)void context.close();};
  },[]);
  const closeRadio=()=>{radioReadyRef.current=false;pendingCommandRef.current=null;setRadio(false);publishRadioState({...radioStateRef.current,playing:false});};
  return <>{radio&&<aside className="productivity-radio-dock" aria-label="Study Radio"><div><strong>Study Radio</strong><button type="button" onClick={()=>{radioCommandRef.current("stop");closeRadio();}} aria-label="Stop and close radio dock">×</button></div><p className="productivity-radio-track" aria-live="polite"><strong>{radioState.title || "Now playing unavailable"}</strong></p><iframe ref={radioFrame} onLoad={onRadioFrameLoad} title="DataMind FM player" src={`${DATAMIND_EMBED_ORIGIN}/?layout=mini&theme=auto&title=1`} allow="autoplay"/><div className="productivity-radio-controls"><button type="button" aria-label={radioState.playing?"Stop radio":"Play radio"} onClick={()=>radioCommandRef.current(radioState.playing?"stop":"play")}>{radioState.playing?<Pause size={14}/>:<Play size={14}/>}</button><button type="button" aria-label={radioState.muted?"Unmute radio":"Mute radio"} onClick={()=>radioCommandRef.current(radioState.muted?"unmute":"mute")}>{radioState.muted?<VolumeX size={14}/>:<Volume2 size={14}/>}</button><label><span>Volume</span><input aria-label="Radio volume" type="range" min="0" max="1" step=".05" value={radioState.volume} onChange={event=>radioCommandRef.current("setVolume",Number(event.target.value))}/></label></div><a href="https://datamind.fm/" target="_blank" rel="noreferrer">Powered by DataMind FM</a></aside>}</>;
}
