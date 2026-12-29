"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Check, Clock3, Trash2, ChevronDown, ChevronUp, Pencil } from "lucide-react";
import { addTimebox, DEFAULT_TIMEBOX_DATA, formatTimeboxMinute, moveTimebox, parseTimeInput, removeTimebox, selectTimeboxes, toggleTimebox } from "./timeboxingModel";
import type { TimeboxData } from "./timeboxingModel";

const STORAGE_KEY = "lycium-timeboxes-v1";
const SELECTED_DATE_KEY = "lycium-timeboxes-selected-date-v1";
const today = () => new Date().toLocaleDateString("en-CA");

function readTimeboxes(): TimeboxData {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as Partial<TimeboxData> | null;
    if (!parsed || !Array.isArray(parsed.blocks)) return DEFAULT_TIMEBOX_DATA;
    return { blocks: parsed.blocks.filter(block => block && typeof block.id === "string" && typeof block.title === "string" && typeof block.date === "string" && Number.isInteger(block.startMinute) && Number.isInteger(block.endMinute) && typeof block.done === "boolean") };
  } catch { return DEFAULT_TIMEBOX_DATA; }
}

export function TimeboxingPlannerUtility() {
  const [data, setData] = useState<TimeboxData>(DEFAULT_TIMEBOX_DATA);
  const [loaded, setLoaded] = useState(false);
  const [date, setDate] = useState(today);
  const [title, setTitle] = useState("");
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("10:00");
  const [editId, setEditId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const drag = useRef<{id:string;y:number;start:number}|null>(null);
  useEffect(() => { setData(readTimeboxes()); try { setDate(localStorage.getItem(SELECTED_DATE_KEY) || today()); } catch { setDate(today()); } setLoaded(true); }, []);
  useEffect(() => { if (loaded) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* Remain usable in this session if storage is unavailable. */ } } }, [data, loaded]);
  useEffect(() => { if (loaded) { try { localStorage.setItem(SELECTED_DATE_KEY, date); } catch { /* Keep the selected day for this session. */ } } }, [date, loaded]);
  useEffect(() => { const sync = (event: StorageEvent) => { if (event.key === STORAGE_KEY) setData(readTimeboxes()); }; window.addEventListener("storage", sync); return () => window.removeEventListener("storage", sync); }, []);

  const blocks = useMemo(() => selectTimeboxes(data, date), [data, date]);
  const addBlock = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const startMinute = parseTimeInput(start); const endMinute = parseTimeInput(end);
    if (startMinute === null || endMinute === null || endMinute <= startMinute) { setError("Choose an end time after the start time."); return; }
    const editing = data.blocks.find(block => block.id === editId);
    if (editId && !editing) { setEditId(null); setTitle(""); setError("The time block was removed. Enter a new task to schedule it again."); return; }
    const base = editing ? removeTimebox(data, editing.id) : data;
    const next = addTimebox(base, { id: editing?.id ?? crypto.randomUUID(), title, date, startMinute, endMinute, done: editing?.done ?? false });
    if (next === base) { setError("That time overlaps another block, or the title is empty."); return; }
    setData(next); setTitle(""); setEditId(null); setError("");
  };
  const shiftBlock=(id:string,delta:number)=>{const block=blocks.find(item=>item.id===id);if(!block)return;const next=moveTimebox(data,id,block.startMinute+delta);if(next===data){setError("That move overlaps another block or falls outside this day.");return;}setData(next);setError("");};
  const finishDrag=(event:React.PointerEvent<HTMLLIElement>)=>{const active=drag.current;if(!active||active.id!==event.currentTarget.dataset.blockId)return;const delta=Math.round((event.clientY-active.y)/15)*15;drag.current=null;if(delta===0)return;const next=moveTimebox(data,active.id,active.start+delta);if(next===data)setError("That move overlaps another block or falls outside this day.");else{setData(next);setError("");}};

  return <section className="timeboxing-planner" aria-label="Timeboxing Planner" aria-busy={!loaded}>
    <header><div><span><CalendarDays size={18}/> Daily timebox</span><p>Drag a block to move it in 15-minute steps, or use its move buttons. Blocks on the same day cannot overlap.</p></div></header>
    <label className="timeboxing-date"><span>Planning day</span><input aria-label="Planning day" type="date" value={date} onChange={event => { setDate(event.target.value); setEditId(null); setTitle(""); setError(""); }}/></label>
    <form className="timeboxing-form" onSubmit={addBlock}>
      <label><span>Task or activity</span><input aria-label="Task or activity" placeholder="Read chapter 4" value={title} onChange={event => setTitle(event.target.value)} required maxLength={100}/></label>
      <label><span>Start</span><input aria-label="Start time" type="time" value={start} onChange={event => setStart(event.target.value)} required/></label>
      <label><span>End</span><input aria-label="End time" type="time" value={end} onChange={event => setEnd(event.target.value)} required/></label>
      <button type="submit">{editId ? "Save time block" : "Add time block"}</button>{editId && <button type="button" onClick={() => { setEditId(null); setTitle(""); setError(""); }}>Cancel edit</button>}
    </form>
    <p role="status">{blocks.reduce((sum, block) => sum+block.endMinute-block.startMinute,0)} min scheduled · {blocks.filter(block=>!block.done).reduce((sum,block)=>sum+block.endMinute-block.startMinute,0)} min remaining</p>
    {error && <p className="timeboxing-error" role="alert">{error}</p>}
    {!loaded ? <p role="status">Loading your plan…</p> : blocks.length === 0 ? <div className="timeboxing-empty"><Clock3 size={20}/><p>No blocks planned for this day yet.</p></div> : <div className="timeboxing-day-scroll"><div className="timeboxing-day-view" aria-label={`Schedule for ${date}`}><div className="timeboxing-hour-gutter" aria-hidden="true">{Array.from({length:24},(_,hour)=><span key={hour} style={{top:`${hour*60}px`}}>{formatTimeboxMinute(hour*60)}</span>)}</div><ol className="timeboxing-day-blocks" aria-label="Scheduled time blocks">{blocks.map(block=><li key={block.id} data-block-id={block.id} onPointerDown={event=>{if((event.target as HTMLElement).closest("button"))return;drag.current={id:block.id,y:event.clientY,start:block.startMinute};event.currentTarget.setPointerCapture(event.pointerId);}} onPointerUp={finishDrag} onPointerCancel={()=>{drag.current=null;}} className={block.done ? "is-done" : ""} style={{top:`${block.startMinute}px`,height:`${Math.max(block.endMinute-block.startMinute,38)}px`}}><div className="timeboxing-day-block-heading"><span>{formatTimeboxMinute(block.startMinute)}–{formatTimeboxMinute(block.endMinute)}</span><div><button type="button" className="timeboxing-move" aria-label={`Move ${block.title} 15 minutes earlier`} onClick={()=>shiftBlock(block.id,-15)}><ChevronUp size={14}/></button><button type="button" className="timeboxing-move" aria-label={`Move ${block.title} 15 minutes later`} onClick={()=>shiftBlock(block.id,15)}><ChevronDown size={14}/></button><button type="button" className="timeboxing-complete" aria-label={`${block.done ? "Reopen" : "Complete"} ${block.title}`} aria-pressed={block.done} onClick={() => setData(current => toggleTimebox(current, block.id))}>{block.done && <Check size={14}/>}</button><button type="button" className="timeboxing-move" aria-label={`Edit ${block.title}`} onClick={() => { const inputTime = (minute: number) => `${String(Math.floor(minute/60)).padStart(2,"0")}:${String(minute%60).padStart(2,"0")}`; setEditId(block.id); setTitle(block.title); setStart(inputTime(block.startMinute)); setEnd(inputTime(block.endMinute)); setError(""); }}><Pencil size={14}/></button><button type="button" className="timeboxing-delete" aria-label={`Delete ${block.title}`} onClick={() => { setData(current => removeTimebox(current, block.id)); if (editId === block.id) { setEditId(null); setTitle(""); setError(""); } }}><Trash2 size={14}/></button></div></div><strong>{block.title}</strong></li>)}</ol></div></div>}
    <footer>Plans are saved on this device and are not synced with course schedules or Pomodoro tasks.</footer>
  </section>;
}
