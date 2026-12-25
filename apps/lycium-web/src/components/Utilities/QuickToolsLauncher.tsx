"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createPortal } from "react-dom";
import { ArrowLeft, Grip, Search, Settings2, X } from "lucide-react";
import ToolOpenInNewTab from "../Tools/ToolOpenInNewTab";
import { UTILITY_REGISTRY, getContextualUtilityIds, getUtility } from "./utilityRegistry";
import { filterApplications, isApplicationVisible, isReleaseVisible } from "../../releaseVisibility";
import { DEFAULT_QUICK_TOOLS_PREFERENCES, orderQuickTools, readQuickToolsPreferences, recordQuickToolUse, writeQuickToolsPreferences, type QuickToolsPreferences } from "./quickToolsPreferences";
import PinnedUtilitiesControl from "./PinnedUtilitiesControl";
import type { UnitCategory } from "./utilityModel";

type Props = { recommendations?: string[]; initialUtilityId?: string; initialInput?: string; initialCategory?: UnitCategory; onResult?: (value: string) => void; className?: string };
const DISCOVERABLE_UTILITY_REGISTRY = isReleaseVisible("tools") ? filterApplications(UTILITY_REGISTRY, item => item.id, "navigation") : [];
const utilityIds = DISCOVERABLE_UTILITY_REGISTRY.map(item => item.id);
const labelForMode: Record<QuickToolsPreferences["displayMode"], string> = { hybrid: "Hybrid", pinned: "Pinned", recent: "Recently used", frequent: "Frequently used" };

export default function QuickToolsLauncher({ recommendations = [], initialUtilityId, initialInput, initialCategory, onResult, className = "" }: Props) {
  const pathname = usePathname();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [activeUtilityId, setActiveUtilityId] = useState<string | null>(initialUtilityId ?? null);
  const [customizing, setCustomizing] = useState(false);
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("All");
  const [preferences, setPreferences] = useState<QuickToolsPreferences>(DEFAULT_QUICK_TOOLS_PREFERENCES);

  useEffect(() => {
    const refresh = () => setPreferences(readQuickToolsPreferences(utilityIds));
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("lycium:quicktoolschange", refresh);
    return () => { window.removeEventListener("storage", refresh); window.removeEventListener("lycium:quicktoolschange", refresh); };
  }, []);

  const placePanel = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    const panel = panelRef.current;
    if (!rect || !panel) return;
    // Use the rendered border-box (including fractional pixels). The position
    // is measured layout, not application state, and must adjust before paint
    // when a hydrated or edited utility grows.
    const bounds = panel.getBoundingClientRect();
    const maxRight = Math.max(8, window.innerWidth - Math.ceil(bounds.width) - 8);
    panel.style.top = `${Math.max(8, Math.min(rect.bottom + 8, window.innerHeight - Math.ceil(bounds.height) - 8))}px`;
    panel.style.right = `${Math.max(8, Math.min(maxRight, window.innerWidth - rect.right))}px`;
  }, []);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (panelRef.current?.contains(event.target as Node) || triggerRef.current?.contains(event.target as Node)) return;
      setOpen(false); setActiveUtilityId(null); setCustomizing(false); setQuery("");
      triggerRef.current?.focus({ preventScroll: true });
    };
    const keyboard = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false); setActiveUtilityId(null); setCustomizing(false); setQuery("");
      triggerRef.current?.focus({ preventScroll: true });
    };
    window.addEventListener("resize", placePanel);
    window.addEventListener("scroll", placePanel, true);
    document.addEventListener("pointerdown", dismiss, true);
    document.addEventListener("keydown", keyboard, true);
    if (!activeUtilityId && !customizing) searchRef.current?.focus();
    return () => {
      window.removeEventListener("resize", placePanel);
      window.removeEventListener("scroll", placePanel, true);
      document.removeEventListener("pointerdown", dismiss, true);
      document.removeEventListener("keydown", keyboard, true);
    };
  }, [activeUtilityId, customizing, open, placePanel]);

  useLayoutEffect(() => {
    if (!open || !panelRef.current) return;
    placePanel();
    const observer = new ResizeObserver(placePanel);
    observer.observe(panelRef.current, { box: "border-box" });
    return () => observer.disconnect();
  }, [activeUtilityId, customizing, open, placePanel]);

  const updatePreferences = (next: QuickToolsPreferences) => setPreferences(writeQuickToolsPreferences(next, utilityIds));
  const openUtility = (id: string) => {
    setPreferences(writeQuickToolsPreferences(recordQuickToolUse(preferences, id, utilityIds), utilityIds));
    setActiveUtilityId(id); setCustomizing(false); setQuery("");
  };
  const close = () => { setOpen(false); setActiveUtilityId(null); setCustomizing(false); setQuery(""); triggerRef.current?.focus({ preventScroll: true }); };
  const activeUtility = activeUtilityId ? DISCOVERABLE_UTILITY_REGISTRY.find(item => item.id === activeUtilityId) : undefined;
  const subjects = useMemo(() => ["All", ...new Set(DISCOVERABLE_UTILITY_REGISTRY.map(item => item.subject))], []);
  const matching = useMemo(() => DISCOVERABLE_UTILITY_REGISTRY.filter(item => isApplicationVisible(item.id, query.trim() ? "search" : "navigation") && (subject === "All" || item.subject === subject) && (!query.trim() || `${item.name} ${item.description} ${item.subject}`.toLowerCase().includes(query.trim().toLowerCase()))), [query, subject]);
  const matchingIds = new Set(matching.map(item => item.id));
  const matchesUtility = (item: (typeof UTILITY_REGISTRY)[number] | undefined): item is (typeof UTILITY_REGISTRY)[number] => Boolean(item && matchingIds.has(item.id));
  const contextualRecommendations = (recommendations.length ? recommendations : getContextualRecommendations(pathname ?? "")).filter(id => isApplicationVisible(id, "recommendations"));
  const contextualOrder = orderQuickTools(DISCOVERABLE_UTILITY_REGISTRY.map(item => item.id), preferences, contextualRecommendations);
  const entries = contextualOrder.filter(id => matchingIds.has(id)).map(getUtility).filter(matchesUtility);
  const remaining = matching.filter(item => !contextualOrder.includes(item.id));

  return <>
    {DISCOVERABLE_UTILITY_REGISTRY.length > 0 && <button ref={triggerRef} className={`quick-tools-trigger ${className}`.trim()} type="button" aria-label="Quick Tools" title="Quick Tools" aria-haspopup="dialog" aria-expanded={open} onClick={() => { if (open) close(); else setOpen(true); }}><Grip size={19} aria-hidden="true"/></button>}
    {open && typeof document !== "undefined" && createPortal(<div className="quick-tools-overlay" onPointerDown={event => { if (event.target === event.currentTarget) close(); }}>
      <div ref={panelRef} className={`quick-tools-popover${activeUtility ? " has-utility" : ""}`} role="dialog" aria-label={activeUtility ? activeUtility.name : customizing ? "Customize Quick Tools" : "Quick Tools"}>
        {activeUtility ? <>
          <header className="quick-tools-popover-header"><button type="button" className="quick-tools-back" aria-label="Back to Quick Tools" onClick={() => setActiveUtilityId(null)}><ArrowLeft size={17}/></button><activeUtility.icon size={18}/><h2>{activeUtility.name}</h2><ToolOpenInNewTab href={activeUtility.route} name={activeUtility.name} className="quick-tools-open-tab" onClick={close}/><button type="button" aria-label="Close utility" title="Close" onClick={close}><X size={17}/></button></header>
          <div className="quick-tools-utility-body"><activeUtility.component initialInput={initialInput} initialCategory={initialCategory} onResult={onResult}/></div>
        </> : customizing ? <>
          <header className="quick-tools-popover-header"><button type="button" className="quick-tools-back" aria-label="Back to Quick Tools" onClick={() => setCustomizing(false)}><ArrowLeft size={17}/></button><Settings2 size={18}/><h2>Customize Quick Tools</h2><button type="button" aria-label="Close Quick Tools" onClick={close}><X size={17}/></button></header>
          <div className="quick-tools-customize"><label>Display order<select value={preferences.displayMode} onChange={event => updatePreferences({ ...preferences, displayMode: event.target.value as QuickToolsPreferences["displayMode"] })}>{Object.entries(labelForMode).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><PinnedUtilitiesControl preferences={preferences} onChange={updatePreferences}/><button type="button" className="quick-tools-reset" onClick={() => updatePreferences(DEFAULT_QUICK_TOOLS_PREFERENCES)}>Reset to defaults</button></div>
        </> : <>
          <header className="quick-tools-popover-header"><Grip size={18}/><h2>Quick Tools</h2><button type="button" aria-label="Close Quick Tools" title="Close" onClick={close}><X size={17}/></button></header>
          <label className="quick-tools-search"><Search size={16}/><input ref={searchRef} value={query} onChange={event => setQuery(event.target.value)} placeholder="Search utilities" aria-label="Search utilities" /></label>
          <div className="quick-tools-categories" role="group" aria-label="Filter utilities by subject">{subjects.map(name => <button key={name} type="button" aria-pressed={subject === name} onClick={() => setSubject(name)}>{name}</button>)}</div>
          {preferences.displayMode!=="pinned"&&preferences.pinnedIds.length>0&&<section className="quick-tools-section"><h3>Pinned</h3><div className="quick-tools-grid">{preferences.pinnedIds.map(id=>getUtility(id)).filter(matchesUtility).map(item=><UtilityButton key={item.id} item={item} pinned onClick={()=>openUtility(item.id)} onPin={()=>updatePreferences({...preferences,pinnedIds:preferences.pinnedIds.filter(id=>id!==item.id)})}/>)}</div></section>}
          {preferences.displayMode==="hybrid"&&contextualRecommendations.length>0&&<section className="quick-tools-section"><h3>Suggested here</h3><div className="quick-tools-grid">{contextualRecommendations.map(id=>getUtility(id)).filter(matchesUtility).filter(item=>!preferences.pinnedIds.includes(item.id)).map(item=><UtilityButton key={item.id} item={item} onClick={()=>openUtility(item.id)} onPin={()=>updatePreferences({...preferences,pinnedIds:[...preferences.pinnedIds,item.id]})}/>)}</div></section>}
          {(preferences.displayMode==="recent"||preferences.displayMode==="hybrid")&&preferences.recentIds.length>0&&<section className="quick-tools-section"><h3>Recently used</h3><div className="quick-tools-grid">{preferences.recentIds.map(id=>getUtility(id)).filter(matchesUtility).filter(item=>preferences.displayMode==="recent"||(!preferences.pinnedIds.includes(item.id)&&!contextualRecommendations.includes(item.id))).map(item=><UtilityButton key={item.id} item={item} onClick={()=>openUtility(item.id)} onPin={()=>updatePreferences({...preferences,pinnedIds:[...preferences.pinnedIds,item.id]})}/>)}</div></section>}
          {preferences.displayMode==="recent"&&preferences.recentIds.length===0&&<section className="quick-tools-section"><h3>Recently used</h3><p className="quick-tools-empty">Utilities you open will appear here.</p></section>}
          {(preferences.displayMode==="frequent"||preferences.displayMode==="pinned")&&<section className="quick-tools-section"><h3>{labelForMode[preferences.displayMode]}</h3><div className="quick-tools-grid">{entries.map(item=><UtilityButton key={item.id} item={item} pinned={preferences.pinnedIds.includes(item.id)} onClick={()=>openUtility(item.id)} onPin={()=>updatePreferences({...preferences,pinnedIds:preferences.pinnedIds.includes(item.id)?preferences.pinnedIds.filter(id=>id!==item.id):[...preferences.pinnedIds,item.id]})}/>)}</div>{!entries.length&&<p className="quick-tools-empty">{preferences.displayMode==="pinned"?"Pin a utility to show it here.":"Open a utility to build your frequent list."}</p>}</section>}
          {preferences.displayMode==="hybrid"&&remaining.length>0&&<section className="quick-tools-section"><h3>{query?"Search results":"All utilities"}</h3><div className="quick-tools-grid">{remaining.map(item=><UtilityButton key={item.id} item={item} onClick={()=>openUtility(item.id)} onPin={()=>updatePreferences({...preferences,pinnedIds:[...preferences.pinnedIds,item.id]})}/>)}</div></section>}
          <footer className="quick-tools-popover-footer"><Link href="/tools?category=utilities" onClick={close}>Browse all utilities</Link><button type="button" onClick={()=>{setCustomizing(true);setQuery("")}}>Customize</button></footer>
        </>}
      </div>
    </div>, document.body)}
  </>;
}

function getContextualRecommendations(pathname: string): string[] {
  const contexts = new Set<string>();
  if (pathname.includes("/tools/molecule")) contexts.add("molecule");
  if (pathname.includes("/tools/atom")) contexts.add("atom");
  if (pathname.includes("/tools/periodic-table")) contexts.add("periodic-table");
  if (pathname.includes("/tools/reaction")) contexts.add("reaction");
  if (pathname.includes("/tools/graph")) contexts.add("orvane");
  if (pathname.includes("/tools/practice") || pathname.includes("/courses/") || pathname.includes("/practice")) contexts.add("practice");
  return getContextualUtilityIds([...contexts]);
}

function UtilityButton({ item, onClick }: { item: (typeof UTILITY_REGISTRY)[number]; pinned?: boolean; onClick: () => void; onPin: () => void }) {
  return <div className="quick-tools-item"><button type="button" className="quick-tools-item-main" aria-label={`Open ${item.name}`} onClick={onClick}><item.icon size={19}/><span>{item.name}</span></button></div>;
}
