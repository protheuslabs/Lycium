"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowDownUp, Check, Copy } from "lucide-react";
import { convertUnits, formatUtilityNumber, normalizeRecentUnitPairs, UNIT_CATEGORIES, type RecentUnitPair, type UnitCategory } from "./utilityModel";
import type { UtilityComponentProps } from "./utilityRegistry";

export default function UnitConverter({ initialInput = "1", initialCategory = "length", onResult }: UtilityComponentProps) {
  const instanceId = useId();
  const [category, setCategory] = useState<UnitCategory>(initialCategory);
  const [value, setValue] = useState(initialInput);
  const [recentPairs, setRecentPairs] = useState<RecentUnitPair[]>([]);
  const [copied, setCopied] = useState(false);
  const [restoredPair, setRestoredPair] = useState("");
  const sessionPairs = useRef<RecentUnitPair[]>([]);
  const selected = UNIT_CATEGORIES.find(item => item.id === category) ?? UNIT_CATEGORIES[0]!;
  const [from, setFrom] = useState(selected.units[0]!.id);
  const [to, setTo] = useState(selected.units[1]?.id ?? selected.units[0]!.id);
  const result = useMemo(() => {
    if (!value.trim()) return null;
    const number = Number(value);
    if (!Number.isFinite(number)) return null;
    try { return convertUnits(number, category, from, to); } catch { return null; }
  }, [category, from, to, value]);
  const conversionSample = useMemo(() => {
    const sample = category === "temperature" ? 0 : 1;
    try { return `${formatUtilityNumber(sample)} ${from} = ${formatUtilityNumber(convertUnits(sample, category, from, to))} ${to}`; }
    catch { return ""; }
  }, [category, from, to]);

  useEffect(() => {
    const key = "lycium.unit-converter.recent-pairs";
    let previous = sessionPairs.current;
    try { previous = normalizeRecentUnitPairs(JSON.parse(localStorage.getItem(key) ?? "[]")); }
    catch { /* The current tab remains usable when storage is unavailable. */ }
    const next = from === to ? previous : [{ category, from, to }, ...previous.filter(pair => pair.category !== category || pair.from !== from || pair.to !== to)].slice(0, 6);
    sessionPairs.current = next;
    setRecentPairs(next);
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { /* Keep the in-memory history when storage is unavailable. */ }
  }, [category, from, to]);
  useEffect(() => { setValue(initialInput); }, [initialInput]);
  useEffect(() => { if (initialCategory) { const group=UNIT_CATEGORIES.find(item=>item.id===initialCategory);if(group){setCategory(group.id);setFrom(group.units[0]!.id);setTo(group.units[1]?.id??group.units[0]!.id);} } }, [initialCategory]);

  const changeCategory=(next:UnitCategory)=>{const group=UNIT_CATEGORIES.find(item=>item.id===next)!;setCategory(next);setFrom(group.units[0]!.id);setTo(group.units[1]?.id??group.units[0]!.id)};
  const restorePair=(pair:RecentUnitPair)=>{setCategory(pair.category);setFrom(pair.from);setTo(pair.to);const group=UNIT_CATEGORIES.find(item=>item.id===pair.category)!;setRestoredPair(`${group.units.find(unit=>unit.id===pair.from)!.label} to ${group.units.find(unit=>unit.id===pair.to)!.label} restored.`)};

  const selectStyles = { backgroundColor: "var(--lycium-color-surface-raised)", color: "var(--lycium-color-text)" };
  return <section className="utility-converter" aria-label="Unit converter">
    <label className="utility-field-label" htmlFor={`unit-converter-category-${instanceId}`}>Measurement</label>
    <select id={`unit-converter-category-${instanceId}`} value={category} style={selectStyles} onChange={event => changeCategory(event.target.value as UnitCategory)}>{UNIT_CATEGORIES.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select>
    <div className="utility-converter-units"><label><span className="utility-field-label">From</span><input aria-label="Value to convert" type="number" value={value} onChange={event => setValue(event.target.value)} placeholder="Enter a value"/><select aria-label="Convert from" value={from} style={selectStyles} onChange={event => setFrom(event.target.value)}>{selected.units.map(unit=><option key={unit.id} value={unit.id}>{unit.label} ({unit.id})</option>)}</select></label><button type="button" className="utility-swap-button" aria-label="Swap units" title="Swap units" onClick={() => {setFrom(to);setTo(from)}}><ArrowDownUp size={17}/></button><label><span className="utility-field-label">To</span><input aria-label="Converted value" type="number" value={result === null ? "" : String(result)} onChange={event => { const next = event.target.value; if (!next.trim()) { setValue(""); return; } const number = Number(next); if (Number.isFinite(number)) setValue(String(convertUnits(number, category, to, from))); }} placeholder="Result"/><select aria-label="Convert to" value={to} style={selectStyles} onChange={event => setTo(event.target.value)}>{selected.units.map(unit=><option key={unit.id} value={unit.id}>{unit.label} ({unit.id})</option>)}</select></label></div>
    <div className="utility-conversion-result" aria-live="polite">{result === null ? <span>Enter a valid number to convert.</span> : <><div><small>Conversion result · {value || "0"} {from}</small><output>{formatUtilityNumber(result)} {to}</output><small>Factor · {conversionSample}</small></div><button type="button" aria-label={copied ? "Converted value copied" : "Copy converted value"} title={copied ? "Copied" : "Copy result"} onClick={async () => { try { await navigator.clipboard.writeText(String(result)); onResult?.(String(result)); setCopied(true); window.setTimeout(() => setCopied(false), 1400); } catch { setCopied(false); } }}>{copied ? <Check size={16}/> : <Copy size={16}/>}</button></>}</div>
    {copied && <span className="utility-copy-feedback" role="status">Converted value copied.</span>}
    {recentPairs.length>0&&<section className="utility-recent-conversions" aria-label="Recent conversion pairs"><strong>Recent pairs</strong>{restoredPair&&<span role="status">{restoredPair}</span>}<div>{recentPairs.map((pair,index)=>{const group=UNIT_CATEGORIES.find(item=>item.id===pair.category)!,source=group.units.find(unit=>unit.id===pair.from)!,target=group.units.find(unit=>unit.id===pair.to)!;return <button type="button" key={`${pair.category}:${pair.from}:${pair.to}:${index}`} aria-pressed={category===pair.category&&from===pair.from&&to===pair.to} onClick={()=>restorePair(pair)}>{source.label} → {target.label}</button>})}</div></section>}
  </section>;
}
