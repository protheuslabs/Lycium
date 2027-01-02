"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlarmClock, BarChart3, Check, ChevronRight, ListTodo, Pause, Play, RotateCcw, Settings2, SkipForward, Timer, X } from "lucide-react";
import MathField from "../Math/MathField";
import { normalizeSymbolSearch, matchesSymbolSearch, parsePickerEntries, pickRandomIndexFromPool, pomodoroSeconds, validateCitationInput } from "./AcademicAdvancedUtilityModel";
import type { CitationSourceType, CitationStyle } from "./AcademicAdvancedUtilityModel";
import { groupEntries, shuffleEntries } from "./randomPickerModel";
import "./utilityVisuals.css";

function Field({ label, value, onChange, multiline = false }: { label: string; value: string; onChange: (value: string) => void; multiline?: boolean }) { return <label className="utility-chem-field"><span>{label}</span>{multiline ? <textarea value={value} rows={3} onChange={event => onChange(event.target.value)}/> : <input value={value} onChange={event => onChange(event.target.value)}/>}</label>; }
function Output({ children }: { children: string }) { return <div className="utility-chem-result"><output aria-live="polite">{children}</output></div>; }
function Alert({ children }: { children: string }) { return children ? <p role="alert">{children}</p> : null; }

export function CitationFormatterUtility() {
  const [authors, setAuthors] = useState("Ada Lovelace"), [title, setTitle] = useState("Notes on the Analytical Engine"), [year, setYear] = useState("1843"), [publisher, setPublisher] = useState("Scientific Memoirs"), [url, setUrl] = useState(""), [doi, setDoi] = useState(""), [isbn, setIsbn] = useState(""), [containerTitle, setContainerTitle] = useState(""), [volume, setVolume] = useState(""), [issue, setIssue] = useState(""), [pages, setPages] = useState(""), [sourceType, setSourceType] = useState<CitationSourceType>("book"), [style, setStyle] = useState<CitationStyle>("APA"), [result, setResult] = useState(""), [error, setError] = useState(""), [formatting, setFormatting] = useState(false);
  useEffect(() => {
    let active = true;
    const input = { type: sourceType, authors, title, year, publisher, url, doi, isbn, containerTitle, volume, issue, pages };
    try { validateCitationInput(input); } catch (cause) { setError(cause instanceof Error ? cause.message : "Check publication details."); setResult(""); setFormatting(false); return; }
    setFormatting(true); setError("");
    void import("./citationJsEngine").then(({ formatCslCitation }) => { if (active) setResult(formatCslCitation(input, style)); }).catch(cause => { if (active) { setResult(""); setError(cause instanceof Error ? cause.message : "Could not load the citation styles."); } }).finally(() => { if (active) setFormatting(false); });
    return () => { active = false; };
  }, [authors, title, year, publisher, url, doi, isbn, containerTitle, volume, issue, pages, sourceType, style]);
  return <div className="utility-chemistry citation-formatter"><div className="utility-chem-grid"><label className="utility-chem-field"><span>Source type</span><select aria-label="Source type" value={sourceType} onChange={event => setSourceType(event.target.value as CitationSourceType)}><option value="book">Book</option><option value="article-journal">Journal article</option><option value="webpage">Website</option></select></label><label className="utility-chem-field"><span>Citation style</span><select aria-label="Citation style" value={style} onChange={event => setStyle(event.target.value as CitationStyle)}><option>APA</option><option>MLA</option><option>Chicago</option></select></label></div><Field label="Authors (separate names with semicolons; use Family, Given for compound names)" value={authors} onChange={setAuthors}/><small>For an institutional or group author, prefix the name with org: (for example, org: World Health Organization).</small><Field label="Title" value={title} onChange={setTitle}/><div className="utility-chem-grid"><Field label="Publication year" value={year} onChange={setYear}/>{sourceType === "book" ? <Field label="Publisher" value={publisher} onChange={setPublisher}/> : <Field label={sourceType === "article-journal" ? "Journal or periodical" : "Website name"} value={containerTitle} onChange={setContainerTitle}/>}</div>{sourceType === "article-journal" && <div className="utility-chem-grid"><Field label="Volume" value={volume} onChange={setVolume}/><Field label="Issue" value={issue} onChange={setIssue}/><Field label="Pages" value={pages} onChange={setPages}/></div>}{sourceType === "book" ? <Field label="ISBN (optional)" value={isbn} onChange={setIsbn}/> : <Field label="Publisher (optional)" value={publisher} onChange={setPublisher}/>}<div className="utility-chem-grid"><Field label="DOI (optional)" value={doi} onChange={setDoi}/><Field label="URL (optional)" value={url} onChange={setUrl}/></div><Output>{formatting ? "Formatting with Citation Style Language…" : result || "Complete required metadata to format a citation."}</Output><Alert>{error}</Alert><small>Formatted by Citation.js using CSL styles. APA, MLA, and Chicago author-date. CSL project styles are CC BY-SA 3.0: <a href="https://citationstyles.org/" target="_blank" rel="noreferrer">Citation Style Language</a>.</small></div>;
}

const symbols = [
  ["Greek", [["α","alpha"],["β","beta"],["γ","gamma"],["δ","delta"],["ε","epsilon"],["θ","theta"],["λ","lambda"],["μ","mu"],["π","pi"],["ρ","rho"],["σ","sigma"],["τ","tau"],["φ","phi"],["ω","omega"],["Δ","capital delta"],["Ω","capital omega"]]],
  ["Operators", [["±","plus minus"],["×","multiply"],["÷","divide"],["·","dot product"],["√","square root"],["∑","summation"],["∏","product"],["∫","integral"],["∂","partial derivative"],["∇","nabla"],["∞","infinity"],["≈","approximately equal"],["≠","not equal"],["≤","less than or equal"],["≥","greater than or equal"]]],
  ["Chemistry and physics", [["→","reaction arrow"],["⇌","equilibrium arrow"],["°","degree"],["℃","degrees celsius"],["℉","degrees fahrenheit"],["Å","angstrom"],["ℏ","reduced planck constant"],["₀","subscript zero"],["₁","subscript one"],["₂","subscript two"],["₃","subscript three"],["⁰","superscript zero"],["¹","superscript one"],["²","superscript two"],["³","superscript three"]]],
] as const;
const symbolNames = new Map<string,string>(symbols.flatMap<readonly [string, string]>(([, entries]) => [...entries]));
const RECENT_KEY = "lycium-math-symbol-recent-v1";
const FAVORITES_KEY = "lycium-math-symbol-favorites-v1";
const readStored = (key: string): string[] => { try { const raw = localStorage.getItem(key); const value = raw ? JSON.parse(raw) : []; return Array.isArray(value) ? value.filter(item => typeof item === "string") : []; } catch { return []; } };
const writeStored = (key: string, values: string[]) => { try { localStorage.setItem(key, JSON.stringify(values)); } catch { /* Local storage may be unavailable. */ } };
export function MathSymbolPickerUtility() {
  const [query, setQuery] = useState(""), [selected, setSelected] = useState(""), [status, setStatus] = useState(""), [recent, setRecent] = useState<string[]>([]), [favorites, setFavorites] = useState<string[]>([]), [filter, setFilter] = useState<"all" | "favorites" | "recent">("all");
  const normalized = normalizeSymbolSearch(query);
  useEffect(() => { setRecent(readStored(RECENT_KEY)); setFavorites(readStored(FAVORITES_KEY)); }, []);
  const groups = useMemo(() => symbols.map(([group, entries]) => [group, entries.filter(([symbol, name]) => matchesSymbolSearch(symbol,name,normalized))] as const).filter(([, entries]) => entries.length), [normalized]);
  const visibleRecent = recent.filter(symbol => matchesSymbolSearch(symbol,symbolNames.get(symbol) ?? "",normalized)).slice(0, 12);
  const visibleFavorites = favorites.filter(symbol => matchesSymbolSearch(symbol,symbolNames.get(symbol) ?? "",normalized));
  const toggleFavorite = (symbol: string) => setFavorites(previous => { const isFavorite = previous.includes(symbol); const next = isFavorite ? previous.filter(item => item !== symbol) : [...previous, symbol]; writeStored(FAVORITES_KEY, next); return next; });
  const choose = async (symbol: string) => {
    setSelected(symbol);
    setRecent(previous => { const next = [symbol, ...previous.filter(item => item !== symbol)].slice(0, 12); writeStored(RECENT_KEY, next); return next; });
    try { await navigator.clipboard.writeText(symbol); setStatus(`${symbol} copied to clipboard.`); }
    catch { setStatus(`${symbol} selected. Clipboard access is unavailable in this context.`); }
  };
  return <div className="utility-chemistry"><Field label="Search symbols" value={query} onChange={setQuery}/><div className="utility-symbol-filter" role="group" aria-label="Symbol filters">{(["all","favorites","recent"] as const).map(option => <button type="button" key={option} aria-pressed={filter === option} onClick={() => setFilter(option)}>{option === "all" ? "All" : option === "favorites" ? "Favorites" : "Recent"}</button>)}</div>
      {filter === "recent" && <div className="utility-symbol-groups"><section><h3>Recently used</h3><div>{visibleRecent.length ? visibleRecent.map(symbol => <button type="button" key={symbol} aria-label={`${symbolNames.get(symbol) ?? "Symbol"}, ${symbol}`} onClick={() => void choose(symbol)}>{symbol}</button>) : <p className="utility-symbol-empty">{normalized && recent.length ? "No matching recent symbols." : "Symbols you use will appear here."}</p>}</div></section></div>}
      {filter === "favorites" && <div className="utility-symbol-groups"><section><h3>Favorites</h3><div>{visibleFavorites.length ? visibleFavorites.map(symbol => <button type="button" key={symbol} aria-label={`${symbolNames.get(symbol) ?? "Symbol"}, ${symbol}`} onClick={() => void choose(symbol)}>{symbol}</button>) : <p className="utility-symbol-empty">{normalized && favorites.length ? "No matching favorite symbols." : "Mark any symbol as a favorite with the ☆ button."}</p>}</div></section></div>}
      {filter === "all" && <div className="utility-symbol-groups">{groups.map(([group, entries])=><section key={group}><h3>{group}</h3><div>{entries.map(([symbol,name])=><span key={symbol} className="utility-symbol-button-wrap"><button type="button" aria-label={`${name}, ${symbol}`} title={name} onClick={()=>void choose(symbol)}>{symbol}</button><button type="button" className="utility-symbol-favorite" aria-label={favorites.includes(symbol) ? `Remove ${name} from favorites` : `Add ${name} to favorites`} aria-pressed={favorites.includes(symbol)} onClick={()=>toggleFavorite(symbol)}>{favorites.includes(symbol) ? "★" : "☆"}</button></span>)}</div></section>)}{!groups.length&&<p>No matching symbols.</p>}</div>}{selected&&<Output>{selected}</Output>}<p className="utility-symbol-status" aria-live="polite">{status}</p><small>Select a symbol to copy it for use in an equation, document, or message.</small></div>;
}

const LATEX_TEMPLATE_CATEGORIES = [
  { id: "calculus", label: "Calculus", templates: [["Definite integral", "\\int_{a}^{b} f(x)\\,dx"], ["Indefinite integral", "\\int f(x)\\,dx"], ["Limit", "\\lim_{x \\to a} f(x)"], ["Derivative", "\\frac{d}{dx}f(x)"], ["Partial derivative", "\\frac{\\partial f}{\\partial x}"]] },
  { id: "matrices", label: "Matrices and vectors", templates: [["2x2 matrix", "\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}"], ["Determinant", "\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix}"], ["Cross product", "\\mathbf{a} \\times \\mathbf{b}"], ["Dot product", "\\mathbf{a} \\cdot \\mathbf{b}"]] },
  { id: "fractions", label: "Fractions and ratios", templates: [["Fraction", "\\frac{a}{b}"], ["Mixed fraction", "\\frac{a \\, 1/2}{b}"], ["Binomial coefficient", "\\binom{n}{k}"], ["Percentage of a value", "\\frac{x \\cdot p}{100}"]] },
  { id: "relations", label: "Relations and arrows", templates: [["Approximately equal", "\\approx"], ["Not equal", "\\neq"], ["Less than or equal", "\\leq"], ["Greater than or equal", "\\geq"], ["Maps to", "\\mapsto"], ["Implies", "\\Rightarrow"], ["Equivalent", "\\Leftrightarrow"]] },
];
export function LatexEquationUtility() {
  const [latex, setLatex] = useState("\\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}"), [copied, setCopied] = useState(false), [category, setCategory] = useState("calculus");
  const activeTemplates = LATEX_TEMPLATE_CATEGORIES.find(item => item.id === category)?.templates ?? [];
  const sourceRef = useRef<HTMLTextAreaElement>(null);
  const lastSourceSelection = useRef<{ start: number; end: number } | null>(null);
  const rememberSelection = () => {
    const source = sourceRef.current;
    if (source) lastSourceSelection.current = {start: source.selectionStart, end: source.selectionEnd};
  };
  const insertTemplate = (template: string) => {
    const selection = lastSourceSelection.current;
    if (selection) {
      const after = latex.slice(selection.end);
      const inserted = /\\[A-Za-z]+$/.test(template) && /^[A-Za-z]/.test(after) ? template + " " : template;
      setLatex(latex.slice(0, selection.start) + inserted + after);
      const end = selection.start + inserted.length;
      lastSourceSelection.current = {start: end, end};
      requestAnimationFrame(() => { sourceRef.current?.focus(); sourceRef.current?.setSelectionRange(end, end); });
    } else {
      setLatex(current => current === "" ? template : `${current} ${template}`);
    }
    setCopied(false);
  };
  return <div className="utility-chemistry"><div className="utility-latex-field"><MathField value={latex} label="LaTeX equation" onChange={value=>{lastSourceSelection.current = null; setLatex(value);setCopied(false);}} variant="practice"/></div><p className="utility-latex-caption">Edit the expression above. It is rendered by MathLive while retaining copyable LaTeX.</p><label className="utility-chem-field"><span>LaTeX source</span><textarea ref={sourceRef} value={latex} rows={3} onSelect={rememberSelection} onFocus={rememberSelection} onChange={event=>{setLatex(event.target.value);rememberSelection();setCopied(false);}}/></label><div className="utility-latex-palette" aria-label="Mathematical templates"><small>Templates replace the selected source text, or insert at its cursor.</small>
  <label className="utility-chem-field"><span>Template category</span><select aria-label="LaTeX template category" value={category} onChange={event => setCategory(event.target.value)}>{LATEX_TEMPLATE_CATEGORIES.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
  <div className="utility-latex-templates">{activeTemplates.map(([name, template]) => <button type="button" key={name} aria-label={`Insert ${name} template`} onClick={() => insertTemplate(template)}><strong>{name}</strong><code>{template}</code></button>)}</div>
</div>
<button type="button" className="utility-chem-action" onClick={()=>{void navigator.clipboard.writeText(latex).then(()=>setCopied(true)).catch(()=>setCopied(false));}}>{copied?"Copied":"Copy LaTeX"}</button><small>MathLive is the shared Lycium equation editor; source remains LaTeX for use in compatible tools.</small></div>;
}

function formatClock(totalSeconds: number) { return `${String(Math.floor(totalSeconds / 60)).padStart(2,"0")}:${String(totalSeconds % 60).padStart(2,"0")}`; }
export function PomodoroTimerUtility() {
  type Mode = "focus" | "short" | "long";
  type Task = { id: number; title: string; done: boolean; estimate: number; completed: number };
  const [durations, setDurations] = useState<Record<Mode,string>>({focus:"25",short:"5",long:"15"});
  const [mode,setMode]=useState<Mode>("focus"),[remaining,setRemaining]=useState(1500),[running,setRunning]=useState(false),[finished,setFinished]=useState(false),[settingsOpen,setSettingsOpen]=useState(false),[timerError,setTimerError]=useState(""),[cycles,setCycles]=useState(0),[tasks,setTasks]=useState<Task[]>([{id:1,title:"Study session",done:false,estimate:2,completed:0}]),[taskDraft,setTaskDraft]=useState("");
  const [theme,setTheme]=useState<"Oxford"|"Forest"|"Plum">("Oxford");
  const [finishAt,setFinishAt]=useState<number | null>(null);
  const cyclePosition=cycles%4;
  useEffect(()=>{if(!running)return;const timer=window.setInterval(()=>setRemaining(value=>Math.max(0,value-1)),1000);return()=>window.clearInterval(timer);},[running]);
  useEffect(()=>{if(!running||remaining!==0)return;setRunning(false);setFinished(true);if(mode==="focus")setCycles(count=>count+1);},[mode,remaining,running]);
  const selectMode=(next:Mode)=>{setRunning(false);setFinished(false);setMode(next);try{setRemaining(pomodoroSeconds(Number(durations[next])));setTimerError("");}catch(error){setTimerError(error instanceof Error?error.message:"Check interval values.");}};
  const startPause=()=>{if(running){setRunning(false);return;}try{pomodoroSeconds(Number(durations[mode]));setTimerError("");setFinished(false);setFinishAt(Date.now()+remaining*1000);setRunning(true);}catch(error){setTimerError(error instanceof Error?error.message:"Check interval values.");}};
  const reset=()=>{setRunning(false);setFinished(false);try{setRemaining(pomodoroSeconds(Number(durations[mode])));setTimerError("");}catch(error){setTimerError(error instanceof Error?error.message:"Check interval values.");}};
  const skip=()=>{if(mode==="focus"){const next=cycles%4===3?"long":"short";selectMode(next);}else selectMode("focus");};
  const addTask=()=>{const title=taskDraft.trim();if(!title)return;setTasks(items=>[...items,{id:Date.now(),title,done:false,estimate:1,completed:0}]);setTaskDraft("");};
  const updateDuration=(which:Mode,value:string)=>{setDurations(items=>({...items,[which]:value}));if(mode===which&&!running){const parsed=Number(value);if(Number.isInteger(parsed)&&parsed>=1&&parsed<=180){setRemaining(parsed*60);setTimerError("");}else setTimerError("Set a whole-minute interval from 1 to 180.");}};
  const totalFocusMinutes=cycles*Number(durations.focus);
  return <section className={`pomodoro-app pomodoro-theme-${theme.toLowerCase()}`} aria-label="Pomodoro focus timer">
    <label className="pomodoro-theme-picker">Design concept<select value={theme} onChange={event=>setTheme(event.target.value as typeof theme)}><option>Oxford</option><option>Forest</option><option>Plum</option></select></label>
    <div className="pomodoro-focus-panel"><header><span><Timer size={16}/> {mode==="focus"?"Focus":mode==="short"?"Short break":"Long break"}</span><div><BarChart3 size={15}/><button type="button" aria-label="Timer settings" onClick={()=>setSettingsOpen(value=>!value)}><Settings2 size={15}/></button></div></header>
      <div className="pomodoro-clock-panel"><div className="pomodoro-mode-tabs" role="group" aria-label="Timer mode">{(["focus","short","long"] as const).map(item=><button key={item} type="button" aria-pressed={mode===item} onClick={()=>selectMode(item)}>{item==="focus"?"Focus":item==="short"?"Short break":"Long break"}</button>)}</div>
        <div className="pomodoro-clock" role="timer" aria-label={`${Math.floor(remaining/60)} minutes ${remaining%60} seconds remaining`}>{formatClock(remaining)}</div>
        <div className="pomodoro-cycle" aria-label={`Session ${cyclePosition+1} of 4`}>{Array.from({length:4},(_,index)=><span key={index} className={index<cyclePosition?"is-complete":index===cyclePosition?"is-current":""}/>)}</div><div className="pomodoro-session-label">SESSION {cyclePosition+1} OF 4</div>
        <div className="pomodoro-controls"><button className="pomodoro-start" type="button" onClick={startPause}>{running?<><Pause size={16}/> PAUSE</>:<><Play size={16} fill="currentColor"/> {finished?"START AGAIN":"START"}</>}</button><button type="button" aria-label="Reset timer" onClick={reset}><RotateCcw size={16}/></button><button type="button" aria-label="Skip timer phase" onClick={skip}><SkipForward size={16}/></button></div>
        {finished&&<p role="status" className="pomodoro-finished">{mode==="focus"?"Focus complete. Take a break.":"Break complete. Ready to focus?"}</p>}
      </div>
      {settingsOpen&&<div className="pomodoro-settings"><h3>Timer settings</h3>{(["focus","short","long"] as const).map(item=><label key={item}>{item==="focus"?"Focus":item==="short"?"Short break":"Long break"}<input type="number" min="1" max="180" value={durations[item]} onChange={event=>updateDuration(item,event.target.value)}/></label>)}<button type="button" onClick={()=>setSettingsOpen(false)} aria-label="Close settings"><X size={16}/></button></div>}
      <div className="pomodoro-current-task"><span>CURRENT TASK</span><strong>{tasks.find(item=>!item.done)?.title??"Choose a task to focus on"}</strong></div>
      <div className="pomodoro-task-heading"><strong><ListTodo size={16}/> Tasks</strong><span>{tasks.length} tasks</span></div>
      <div className="pomodoro-task-list">{tasks.map(task=><div className="pomodoro-task" key={task.id}><button type="button" className={task.done?"is-done":""} onClick={()=>setTasks(items=>items.map(item=>item.id===task.id?{...item,done:!item.done}:item))} aria-label={`${task.done?"Reopen":"Complete"} ${task.title}`}>{task.done?<Check size={15}/>:<span/>}</button><span className={task.done?"is-done":""}>{task.title}</span><div><button type="button" aria-label={`Reduce estimate for ${task.title}`} onClick={()=>setTasks(items=>items.map(item=>item.id===task.id?{...item,estimate:Math.max(1,item.estimate-1)}:item))}>−</button><small>{task.completed} / {task.estimate}</small><button type="button" aria-label={`Increase estimate for ${task.title}`} onClick={()=>setTasks(items=>items.map(item=>item.id===task.id?{...item,estimate:item.estimate+1}:item))}>+</button><button type="button" aria-label={`Remove ${task.title}`} onClick={()=>setTasks(items=>items.filter(item=>item.id!==task.id))}><X size={13}/></button></div></div>)}
        <form className="pomodoro-add-task" onSubmit={event=>{event.preventDefault();addTask();}}><input aria-label="New task" placeholder="Add a task for this focus session" value={taskDraft} onChange={event=>setTaskDraft(event.target.value)}/><button type="submit"><ChevronRight size={16}/> Add task</button></form>
      </div>
      <div className="pomodoro-stats"><div><span>Focused today</span><strong>{totalFocusMinutes} min</strong></div><div><span>Sessions</span><strong>{cycles} / 4</strong></div><div><span><AlarmClock size={13}/> Estimated finish</span><strong>{running&&finishAt!==null?new Date(finishAt).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"}):"—"}</strong></div></div>
      {timerError&&<Alert>{timerError}</Alert>}
    </div><p className="pomodoro-disclaimer">Track focus sessions alongside your Lycium study plan. Session and task data stay on this device.</p>
  </section>;
}

const WHEEL_COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4", "#ef4444", "#84cc16"];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function wedgePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${cx} ${cy} L ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)} Z`;
}

export function RandomPickerUtility() {
  const [input, setInput] = useState("Question 1\nQuestion 2\nQuestion 3");
  const [withoutReplacement, setWithoutReplacement] = useState(false);
  const [drawnIndices, setDrawnIndices] = useState<number[]>([]);
  const [picked, setPicked] = useState("");
  const [wheelDeg, setWheelDeg] = useState(0);
  const [error, setError] = useState("");
  const [groupSize, setGroupSize] = useState("2");
  const [balanced, setBalanced] = useState(true);
  const [groups, setGroups] = useState<string[][]>([]);
  const [groupCopyStatus, setGroupCopyStatus] = useState("");

  const entries = useMemo(() => parsePickerEntries(input), [input]);
  const usedSet = useMemo(() => new Set(drawnIndices), [drawnIndices]);
  const remainingIndices = useMemo(
    () => entries.map((_, idx) => idx).filter(idx => !withoutReplacement || !usedSet.has(idx)),
    [entries, usedSet, withoutReplacement],
  );
  const wheelEntries = entries.length <= 24 ? entries : [];
  const sliceAngle = wheelEntries.length > 0 ? 360 / wheelEntries.length : 360;

  const spinAndPick = () => {
    setGroups([]);
    try {
      if (!entries.length) throw new Error("Enter at least one item to choose from.");
      const pool = withoutReplacement ? remainingIndices : entries.map((_, idx) => idx);
      const chosenIdx = pickRandomIndexFromPool(pool);
      const chosenLabel = entries[chosenIdx]!;
      if (withoutReplacement) setDrawnIndices(old => [...old, chosenIdx]);
      if (chosenIdx < wheelEntries.length && wheelEntries.length > 1) {
        const targetCenter = chosenIdx * sliceAngle + sliceAngle / 2;
        const desiredMod = (360 - targetCenter % 360) % 360;
        const currentMod = ((wheelDeg % 360) + 360) % 360;
        const delta = ((desiredMod - currentMod + 360) % 360) + 720;
        setWheelDeg(old => old + delta);
      }
      setPicked(chosenLabel);
      setError("");
    } catch (cause) {
      setPicked("");
      setError(cause instanceof Error ? cause.message : "Enter a list of choices.");
    }
  };

  return <div className="utility-chemistry">
    <Field label="Entries (one per line, or separated by commas/semicolons)" value={input} onChange={value => { setInput(value); setDrawnIndices([]); setPicked(""); setGroups([]); setGroupCopyStatus(""); setWheelDeg(0); setError(""); }} multiline/>
    <div className="utility-picker-options">
      <label className="utility-inline-check">
        <input type="checkbox" checked={withoutReplacement} onChange={event => { setWithoutReplacement(event.target.checked); setDrawnIndices([]); setError(""); }}/>
        <span>Sample without replacement</span>
      </label>
      {withoutReplacement && entries.length > 0 && <span className="utility-picker-remaining">Remaining: {remainingIndices.length} / {entries.length}</span>}
    </div>
    {entries.length > 24 && <p>List mode: all {entries.length} entries remain eligible. The wheel is shown for up to 24 entries.</p>}
    {wheelEntries.length >= 2 && <div className="utility-picker-wheel-wrap">
      <div className="utility-picker-pointer" aria-hidden="true"/>
      <svg className="utility-picker-wheel" style={{ transform: `rotate(${wheelDeg}deg)` }} viewBox="0 0 240 240" role="img" aria-label={`Selection wheel with ${wheelEntries.length} slices${picked ? `, landed on ${picked}` : ""}`}>
        {wheelEntries.map((entry, idx) => {
          const start = idx * sliceAngle, end = start + sliceAngle, mid = start + sliceAngle / 2;
          const used = withoutReplacement && usedSet.has(idx);
          const textPos = polarToCartesian(120, 120, 74, mid);
          const shortLabel = entry.length > 12 ? `${entry.slice(0, 11)}…` : entry;
          return <g key={`${idx}-${entry}`} opacity={used ? 0.35 : 1}>
            <path d={wedgePath(120, 120, 112, start, end)} fill={WHEEL_COLORS[idx % WHEEL_COLORS.length]} stroke="#fff" strokeWidth="1.5"/>
            {wheelEntries.length <= 16 && <text x={textPos.x} y={textPos.y} fill="#fff" fontSize={wheelEntries.length > 10 ? "8" : "10"} fontWeight="700" textAnchor="middle" dominantBaseline="central" transform={`rotate(${mid - 90} ${textPos.x.toFixed(1)} ${textPos.y.toFixed(1)})`}>{shortLabel}</text>}
          </g>;
        })}
        <circle cx="120" cy="120" r="14" fill="var(--lycium-color-surface-raised,#fff)" stroke="var(--lycium-color-border,#cbd5e1)" strokeWidth="2"/>
      </svg>
    </div>}
    <div className="utility-picker-actions">
      <button type="button" className="utility-chem-action" onClick={spinAndPick}>Pick randomly</button>
      {withoutReplacement && drawnIndices.length > 0 && <button type="button" className="utility-chem-action" onClick={() => { setDrawnIndices([]); setPicked(""); setWheelDeg(0); setError(""); }}>Reset pool</button>}
    </div>
    {picked && <Output>{picked}</Output>}
    <section className="utility-list-card" aria-label="Random groups">
      <strong>Make random groups</strong>
      <div className="utility-row-actions" style={{ flexWrap: "wrap" }}>
        <label className="utility-chem-field"><span>Maximum group size</span><input type="number" min={2} max={12} step={1} value={groupSize} onChange={event => { setGroupSize(event.target.value); setGroups([]); }}/></label>
        <label className="utility-inline-check"><input type="checkbox" checked={balanced} onChange={event => { setBalanced(event.target.checked); setGroups([]); }}/> Balance sizes</label>
        <button type="button" className="utility-chip" disabled={entries.length < 2 || !Number.isInteger(Number(groupSize)) || Number(groupSize) < 2 || Number(groupSize) > 12}
          onClick={() => { setPicked(""); setError(""); setGroupCopyStatus(""); setGroups(groupEntries(shuffleEntries(entries), Number(groupSize), balanced)); }}>Split into groups</button>
      </div>
      {groups.length > 0 && <button type="button" className="utility-chip" onClick={async () => {
        try {
          await navigator.clipboard.writeText(groups.map((group, index) => `Group ${index + 1}: ${group.join(", ")}`).join("\n"));
          setError("");
          setGroupCopyStatus("Groups copied.");
        } catch { setGroupCopyStatus("Clipboard unavailable."); }
      }}>Copy groups</button>}
      {groupCopyStatus && <small role="status">{groupCopyStatus}</small>}
      {groups.length > 0 && <div className="grid gap-2 sm:grid-cols-2" aria-live="polite">{groups.map((group, index) => <div key={index} className="utility-list-card"><strong>Group {index + 1} · {group.length}</strong><ul>{group.map((entry, i) => <li key={i}>{entry}</li>)}</ul></div>)}</div>}
      <small>Groups use the full entry list, independently of the draw pool.</small>
    </section>
    {withoutReplacement && drawnIndices.length > 0 && <details><summary>Draw history ({drawnIndices.length})</summary><ol>{drawnIndices.map(index => <li key={index}>{entries[index]}</li>)}</ol></details>}
    <Alert>{error}</Alert>
    <small>{withoutReplacement ? "Without-replacement mode draws each entry once until reset." : "Each nonempty entry is an equally likely choice. Repeated entries count as separate choices."}</small>
  </div>;
}
