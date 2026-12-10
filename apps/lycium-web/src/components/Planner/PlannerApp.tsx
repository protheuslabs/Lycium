"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Download, Plus, Trash2 } from "lucide-react";
import TopBar from "../TopBar/TopBar";
import ToolWorkspaceHeader from "../Tools/ToolWorkspaceHeader";
import { useSupabaseCourseAuth } from "../../hooks/useSupabaseCourseAuth";
import {
  buildPlannerIcs,
  computeDayEventLayout,
  DEFAULT_CALENDARS,
  expandEventsForDate,
  formatHourLabel,
  getMonthGridDates,
  getWeekDates,
  toIsoDate,
  type PlannerCalendar,
  type PlannerEvent,
  type PlannerRecurrence,
  type PlannerTask,
  type PlannerView,
} from "./plannerModel";
import "./planner.css";

const STORAGE_KEY = "lycium-planner-studio:v1";
const HOURS = Array.from({ length: 24 }, (_, i) => i);

function toTimeInput(hourFloat: number): string {
  const h = Math.floor(Math.max(0, Math.min(23.99, hourFloat)));
  const m = Math.round((hourFloat - h) * 60) % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function fromTimeInput(val: string): number {
  const [hStr, mStr] = val.split(":");
  const h = Number(hStr) || 0;
  const m = Number(mStr) || 0;
  return h + m / 60;
}

export default function PlannerApp() {
  const auth = useSupabaseCourseAuth();
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [view, setView] = useState<PlannerView>("week");
  const [calendars, setCalendars] = useState<PlannerCalendar[]>(DEFAULT_CALENDARS);
  const [events, setEvents] = useState<PlannerEvent[]>([]);
  const [tasks, setTasks] = useState<PlannerTask[]>([
    { id: "t1", title: "Read chapter 4", durationMin: 45, completed: false, calendarId: "study" },
    { id: "t2", title: "Chem homework", durationMin: 90, completed: false, calendarId: "assignments" },
  ]);
  const [taskDraft, setTaskDraft] = useState("");
  const [editingEvent, setEditingEvent] = useState<PlannerEvent | null>(null);
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);
  const hydratedRef = useRef(false);
  const gridWrapRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { calendars?: PlannerCalendar[]; events?: PlannerEvent[]; tasks?: PlannerTask[] };
        if (parsed.calendars?.length) setCalendars(parsed.calendars);
        if (Array.isArray(parsed.events)) setEvents(parsed.events);
        if (Array.isArray(parsed.tasks)) setTasks(parsed.tasks);
      }
    } catch {
      /* Optional */
    }
    hydratedRef.current = true;
    gridWrapRef.current?.scrollTo({ top: 8 * 54, behavior: "auto" });
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ calendars, events, tasks }));
    } catch {
      /* Optional */
    }
  }, [calendars, events, tasks]);

  const weekDates = useMemo(() => getWeekDates(anchorDate), [anchorDate]);
  const todayIso = toIsoDate(new Date());
  const visibleCalendarIds = useMemo(() => new Set(calendars.filter((c) => c.visible).map((c) => c.id)), [calendars]);
  const calendarColor = (id: string) => calendars.find((c) => c.id === id)?.color ?? "#3b82f6";

  const shiftRange = (delta: number) => {
    const next = new Date(anchorDate);
    if (view === "day") next.setDate(next.getDate() + delta);
    else if (view === "month") next.setMonth(next.getMonth() + delta);
    else next.setDate(next.getDate() + delta * 7);
    setAnchorDate(next);
  };

  const openCreateModal = (dateIso = todayIso, startHour = 9) => {
    setEditingEvent({
      id: `ev-${Date.now()}`,
      title: "",
      dateIso,
      startHour,
      durationHours: 1,
      calendarId: calendars[0]?.id ?? "classes",
      recurrence: "none",
    });
  };

  const saveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEvent || !editingEvent.title.trim()) return;
    setEvents((curr) => {
      const exists = curr.some((ev) => ev.id === editingEvent.id);
      return exists ? curr.map((ev) => (ev.id === editingEvent.id ? editingEvent : ev)) : [...curr, editingEvent];
    });
    setEditingEvent(null);
  };

  const exportIcs = () => {
    const ics = buildPlannerIcs(events);
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lycium-planner.ics";
    a.click();
    URL.revokeObjectURL(url);
  };

  const rangeLabel = useMemo(() => {
    if (view === "day") return anchorDate.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
    if (view === "month") return anchorDate.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    const start = weekDates[0]!;
    const end = weekDates[6]!;
    return `${start.toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${end.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
  }, [anchorDate, view, weekDates]);

  const displayedDays = view === "day" ? [anchorDate] : weekDates;

  return (
    <div className="planner-studio">
      <TopBar currentPage="tools" auth={auth} />
      <ToolWorkspaceHeader
        title="Planner"
        icon={<CalendarIcon size={18} aria-hidden="true" />}
        standaloneHref="/tools/planner"
        standardActions={[{ id: "download", label: "Export .ics", icon: <Download size={14} />, onClick: exportIcs }]}
        help={{
          summary: "General-purpose calendar, task inbox, and timeboxing workspace for classes, work, and personal commitments.",
          howToUse: [
            "Click any time slot or '+ Create' to add an event or recurring class.",
            "Drag unscheduled tasks from the sidebar onto any calendar slot to timebox them.",
            "Toggle calendar visibility in 'My calendars' or export your schedule as an .ics file.",
          ],
          privacy: "Your calendars, events, and tasks are stored locally in your browser.",
        }}
        compact
      />

      <div className="planner-toolbar">
        <div className="planner-toolbar-left">
          <button type="button" className="planner-create-btn" onClick={() => openCreateModal()}>
            <Plus size={15} /> Create
          </button>
          <button type="button" className="planner-nav-btn" onClick={() => setAnchorDate(new Date())}>
            Today
          </button>
        </div>
        <div className="planner-toolbar-center">
          <button type="button" className="planner-nav-btn" aria-label="Previous" onClick={() => shiftRange(-1)}>
            <ChevronLeft size={16} />
          </button>
          <span className="planner-range-label">{rangeLabel}</span>
          <button type="button" className="planner-nav-btn" aria-label="Next" onClick={() => shiftRange(1)}>
            <ChevronRight size={16} />
          </button>
        </div>
        <div className="planner-toolbar-right" role="group" aria-label="Calendar view">
          {(["day", "week", "month", "agenda"] as const).map((v) => (
            <button
              key={v}
              type="button"
              className="planner-nav-btn"
              aria-pressed={view === v}
              style={view === v ? { background: "var(--lycium-color-accent)", color: "#fff", borderColor: "var(--lycium-color-accent)" } : undefined}
              onClick={() => setView(v)}
            >
              {v[0]!.toUpperCase() + v.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="planner-body">
        <aside className="planner-sidebar" aria-label="Calendars and unscheduled tasks">
          <section aria-label="Mini calendar">
            <h2>{anchorDate.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2, textAlign: "center", fontSize: "0.7rem" }}>
              {["M", "T", "W", "T", "F", "S", "S"].map((d, idx) => <span key={idx} style={{ opacity: 0.6 }}>{d}</span>)}
              {getMonthGridDates(anchorDate.getFullYear(), anchorDate.getMonth()).map((cell) => (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setAnchorDate(cell.date)}
                  style={{
                    border: 0,
                    borderRadius: 4,
                    padding: "3px 0",
                    cursor: "pointer",
                    background: cell.iso === toIsoDate(anchorDate) ? "var(--lycium-color-accent)" : "transparent",
                    color: cell.iso === toIsoDate(anchorDate) ? "#fff" : "inherit",
                    opacity: cell.inMonth ? 1 : 0.4,
                    fontWeight: cell.iso === todayIso ? 700 : 400,
                  }}
                >
                  {cell.date.getDate()}
                </button>
              ))}
            </div>
          </section>

          <section>
            <h2>My calendars</h2>
            <div className="planner-cal-list">
              {calendars.map((cal) => (
                <label key={cal.id} className="planner-cal-item">
                  <input
                    type="checkbox"
                    checked={cal.visible}
                    onChange={() => setCalendars((curr) => curr.map((c) => (c.id === cal.id ? { ...c, visible: !c.visible } : c)))}
                  />
                  <span className="planner-cal-dot" style={{ background: cal.color }} />
                  <span>{cal.name}</span>
                </label>
              ))}
            </div>
          </section>

          <section>
            <h2>Unscheduled tasks</h2>
            <div className="planner-task-list">
              {tasks.filter((t) => !t.completed).map((t) => (
                <div
                  key={t.id}
                  className="planner-task-card"
                  draggable
                  onDragStart={() => setDragTaskId(t.id)}
                >
                  <strong>{t.title}</strong>
                  <small>{t.durationMin} min</small>
                </div>
              ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!taskDraft.trim()) return;
                  setTasks((curr) => [...curr, { id: `t-${Date.now()}`, title: taskDraft.trim(), durationMin: 45, completed: false, calendarId: "study" }]);
                  setTaskDraft("");
                }}
                style={{ display: "flex", gap: 4, marginTop: 4 }}
              >
                <input
                  aria-label="New unscheduled task"
                  placeholder="+ Add task…"
                  value={taskDraft}
                  onChange={(e) => setTaskDraft(e.target.value)}
                  style={{ flex: 1, minWidth: 0, padding: "0.35rem 0.5rem", borderRadius: 6, border: "1px solid var(--lycium-color-border)", background: "var(--lycium-color-surface-raised)", color: "inherit", fontSize: "0.8rem" }}
                />
              </form>
            </div>
          </section>
        </aside>

        <main ref={gridWrapRef} className="planner-grid-wrap">
          {(view === "week" || view === "day") && (
            <div className="planner-week-grid" style={view === "day" ? { gridTemplateColumns: "56px 1fr", minWidth: 0 } : undefined}>
              <div />
              {displayedDays.map((d) => {
                const iso = toIsoDate(d);
                return (
                  <div key={iso} className={`planner-day-header ${iso === todayIso ? "is-today" : ""}`}>
                    {d.toLocaleDateString(undefined, { weekday: "short", day: "numeric" }).toUpperCase()}
                  </div>
                );
              })}

              {HOURS.map((hour) => (
                <>
                  <div key={`lbl-${hour}`} className="planner-hour-label">
                    {formatHourLabel(hour)}
                  </div>
                  {displayedDays.map((d) => {
                    const iso = toIsoDate(d);
                    const dayLayout = computeDayEventLayout(
                      expandEventsForDate(events, iso).filter((ev) => visibleCalendarIds.has(ev.calendarId)),
                    );
                    const slotEvents = dayLayout.filter((item) => Math.floor(item.event.startHour) === hour);
                    const nowDate = new Date();
                    const showNowLine = iso === todayIso && nowDate.getHours() === hour;
                    const nowTopPx = (nowDate.getMinutes() / 60) * 54;
                    return (
                      <div
                        key={`${iso}-${hour}`}
                        className="planner-slot"
                        onClick={() => openCreateModal(iso, hour)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (!dragTaskId) return;
                          const task = tasks.find((t) => t.id === dragTaskId);
                          if (task) {
                            setEvents((curr) => [
                              ...curr,
                              { id: `ev-${Date.now()}`, title: task.title, dateIso: iso, startHour: hour, durationHours: Math.max(0.5, task.durationMin / 60), calendarId: task.calendarId, taskId: task.id },
                            ]);
                          }
                          setDragTaskId(null);
                        }}
                      >
                        {showNowLine && (
                          <div
                            aria-hidden="true"
                            style={{ position: "absolute", left: 0, right: 0, top: `${nowTopPx}px`, height: 2, background: "#ef4444", zIndex: 4, pointerEvents: "none" }}
                          />
                        )}
                        {slotEvents.map(({ event: ev, column, totalColumns }) => {
                          const topOffsetPx = (ev.startHour - Math.floor(ev.startHour)) * 54;
                          const widthPct = 100 / totalColumns;
                          return (
                            <button
                              key={ev.id}
                              type="button"
                              className="planner-event-block"
                              style={{
                                background: calendarColor(ev.calendarId),
                                top: `${topOffsetPx + 1}px`,
                                left: `calc(${column * widthPct}% + 2px)`,
                                width: `calc(${widthPct}% - 4px)`,
                                right: "auto",
                                height: `${Math.max(24, ev.durationHours * 54 - 3)}px`,
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingEvent(ev);
                              }}
                            >
                              <strong>{ev.title}</strong>
                              <small>{formatHourLabel(ev.startHour)}</small>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </>
              ))}
            </div>
          )}

          {view === "agenda" && (
            <div className="planner-agenda-list">
              {(() => {
                const days = Array.from({ length: 14 }, (_, i) => {
                  const d = new Date(anchorDate);
                  d.setDate(anchorDate.getDate() + i);
                  const iso = toIsoDate(d);
                  const items = expandEventsForDate(events, iso)
                    .filter((ev) => visibleCalendarIds.has(ev.calendarId))
                    .sort((a, b) => a.startHour - b.startHour);
                  return { d, iso, items };
                }).filter((group) => group.items.length > 0);

                if (days.length === 0) {
                  return <p style={{ opacity: 0.7 }}>No scheduled events in the next 14 days. Click “+ Create” or any time slot to add one.</p>;
                }

                return days.map((group) => (
                  <div key={group.iso} style={{ display: "grid", gap: "0.4rem" }}>
                    <strong style={{ fontSize: "0.82rem", color: "var(--lycium-color-text-muted)" }}>
                      {group.d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}
                    </strong>
                    {group.items.map((ev) => (
                      <button
                        key={`${group.iso}-${ev.id}`}
                        type="button"
                        className="planner-task-card"
                        style={{ borderLeft: `4px solid ${calendarColor(ev.calendarId)}`, textAlign: "left" }}
                        onClick={() => setEditingEvent(ev)}
                      >
                        <strong>{ev.title}</strong>
                        <small>{formatHourLabel(ev.startHour)} ({ev.durationHours}h)</small>
                      </button>
                    ))}
                  </div>
                ));
              })()}
            </div>
          )}

          {view === "month" && (
            <div className="planner-month-grid is-continuous">
              {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((wd) => (
                <div key={wd} className="planner-day-header">{wd}</div>
              ))}
              {getMonthGridDates(anchorDate.getFullYear(), anchorDate.getMonth()).map((cell) => {
                const dayEvents = expandEventsForDate(events, cell.iso).filter((ev) => visibleCalendarIds.has(ev.calendarId));
                return (
                  <div
                    key={cell.iso}
                    className={`planner-month-cell ${cell.inMonth ? "" : "is-outside"} ${cell.iso === todayIso ? "is-today" : ""}`}
                    onClick={() => openCreateModal(cell.iso, 9)}
                  >
                    <strong>{cell.date.getDate()}</strong>
                    {dayEvents.slice(0, 3).map((ev) => (
                      <span key={ev.id} style={{ background: calendarColor(ev.calendarId), color: "#fff", padding: "2px 5px", borderRadius: 4, fontSize: "0.7rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {ev.title}
                      </span>
                    ))}
                    {dayEvents.length > 3 && <small style={{ opacity: 0.7 }}>+{dayEvents.length - 3} more</small>}
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {editingEvent && (
        <div className="tool-help-backdrop" role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) setEditingEvent(null); }}>
          <div className="tool-help-dialog">
            <h2 style={{ marginTop: 0 }}>Event</h2>
            <form onSubmit={saveEvent} style={{ display: "grid", gap: "0.75rem" }}>
              <input aria-label="Event title" placeholder="Event title" value={editingEvent.title} onChange={(e) => setEditingEvent({ ...editingEvent, title: e.target.value })} autoFocus />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
                <input type="date" aria-label="Date" value={editingEvent.dateIso} onChange={(e) => setEditingEvent({ ...editingEvent, dateIso: e.target.value })} />
                <select aria-label="Calendar" value={editingEvent.calendarId} onChange={(e) => setEditingEvent({ ...editingEvent, calendarId: e.target.value })}>
                  {calendars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.5rem" }}>
                <input
                  type="time"
                  aria-label="Start time"
                  value={toTimeInput(editingEvent.startHour)}
                  onChange={(e) => setEditingEvent({ ...editingEvent, startHour: fromTimeInput(e.target.value) })}
                />
                <input
                  type="time"
                  aria-label="End time"
                  value={toTimeInput(editingEvent.startHour + editingEvent.durationHours)}
                  onChange={(e) => {
                    const endH = fromTimeInput(e.target.value);
                    const dur = Math.max(0.25, endH - editingEvent.startHour);
                    setEditingEvent({ ...editingEvent, durationHours: dur });
                  }}
                />
                <select aria-label="Recurrence" value={editingEvent.recurrence ?? "none"} onChange={(e) => setEditingEvent({ ...editingEvent, recurrence: e.target.value as PlannerRecurrence })}>
                  <option value="none">No repeat</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem" }}>
                <button type="button" className="planner-nav-btn" onClick={() => { setEvents((curr) => curr.filter((ev) => ev.id !== editingEvent.id)); setEditingEvent(null); }}>
                  <Trash2 size={14} /> Delete
                </button>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button type="button" className="planner-nav-btn" onClick={() => setEditingEvent(null)}>Cancel</button>
                  <button type="submit" className="planner-create-btn">Save</button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
