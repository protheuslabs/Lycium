"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowDownUp, Copy } from "lucide-react";
import { convertUnits, formatUtilityNumber, normalizeRecentUnitPairs, UNIT_CATEGORIES, type RecentUnitPair, type UnitCategory } from "./utilityModel";
import type { UtilityComponentProps } from "./utilityRegistry";

export default function UnitConverter({ initialInput = "1", initialCategory = "length", onResult }: UtilityComponentProps) {
  const instanceId = useId();
  const [category, setCategory] = useState<UnitCategory>(initialCategory);
  const [value, setValue] = useState(initialInput);
  const [recentPairs, setRecentPairs] = useState<RecentUnitPair[]>([]);
  const sessionPairs = useRef<RecentUnitPair[]>([]);
  const selected = UNIT_CATEGORIES.find(item => item.id === category) ?? UNIT_CATEGORIES[0]!;
  const [from, setFrom] = useState(selected.units[0]!.id);
  const [to, setTo] = useState(selected.units[1]?.id ?? selected.units[0]!.id);
  const conversion = useMemo(() => {
    if (!value.trim()) return { result: null as number | null, error: "" };
    const number = Number(value);
    if (!Number.isFinite(number)) return { result: null, error: "Enter a valid number to convert." };
    try { return { result: convertUnits(number, category, from, to), error: "" }; }
    catch (cause) { return { result: null, error: cause instanceof Error ? cause.message : "Could not convert those units." }; }
  }, [category, from, to, value]);
  const result = conversion.result;
  const conversionSample = useMemo(() => {
    if (category === "temperature") {
      try { return `${formatUtilityNumber(0)} ${from} = ${formatUtilityNumber(convertUnits(0, category, from, to))} ${to}`; }
      catch { return ""; }
    }
    try { return `1 ${from} = ${formatUtilityNumber(convertUnits(1, category, from, to))} ${to}`; }
    catch { return ""; }
  }, [category, from, to]);
  const allUnits = selected.units.map(unit => {
    if (result === null && conversion.error) return { id: unit.id, label: unit.label, value: "—" };
    const number = Number(value);
    if (!value.trim() || !Number.isFinite(number)) return { id: unit.id, label: unit.label, value: "—" };
    try { return { id: unit.id, label: unit.label, value: formatUtilityNumber(convertUnits(number, category, from, unit.id)) }; }
    catch { return { id: unit.id, label: unit.label, value: "—" }; }
  });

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
  const restorePair=(pair:RecentUnitPair)=>{setCategory(pair.category);setFrom(pair.from);setTo(pair.to)};

  const selectStyles = { backgroundColor: "var(--lycium-color-surface-raised)", color: "var(--lycium-color-text)" };
  return <section className="utility-converter" aria-label="Unit converter">
    <label className="utility-field-label" htmlFor={`unit-converter-category-${instanceId}`}>Measurement</label>
    <select id={`unit-converter-category-${instanceId}`} value={category} style={selectStyles} onChange={event => changeCategory(event.target.value as UnitCategory)}>{UNIT_CATEGORIES.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select>
    <div className="utility-converter-units"><label><span className="utility-field-label">From</span><input aria-label="Value to convert" type="number" value={value} onChange={event => setValue(event.target.value)} placeholder="Enter a value"/><select aria-label="Convert from" value={from} style={selectStyles} onChange={event => setFrom(event.target.value)}>{selected.units.map(unit=><option key={unit.id} value={unit.id}>{unit.label} ({unit.id})</option>)}</select></label><button type="button" className="utility-swap-button" aria-label="Swap units" title="Swap units" onClick={() => {setFrom(to);setTo(from)}}><ArrowDownUp size={17}/></button><label><span className="utility-field-label">To</span><input aria-label="Converted value" type="number" value={result === null ? "" : String(Number(result.toPrecision(10)))} onChange={event => { const next = event.target.value; if (!next.trim()) { setValue(""); return; } const number = Number(next); if (Number.isFinite(number)) { try { setValue(String(convertUnits(number, category, to, from))); } catch { /* Keep the previous source value when the reverse conversion is invalid. */ } } }} placeholder="Result"/><select aria-label="Convert to" value={to} style={selectStyles} onChange={event => setTo(event.target.value)}>{selected.units.map(unit=><option key={unit.id} value={unit.id}>{unit.label} ({unit.id})</option>)}</select></label></div>
    <div className="utility-conversion-result" aria-live="polite">{!value.trim() ? <span>Enter a value to convert.</span> : result === null ? <span role="alert">{conversion.error || "Enter a valid number to convert."}</span> : <><div><small>{category === "temperature" ? "Freezing point of water" : "Conversion factor"}</small><output>{conversionSample}</output></div><button type="button" aria-label="Copy converted value" title="Copy result" onClick={() => { void navigator.clipboard?.writeText(formatUtilityNumber(result)); onResult?.(String(result)); }}><Copy size={16}/></button></>}</div>
    <div className="utility-data-results" aria-label="Converted values in every unit">{allUnits.map(unit => <div key={unit.id}><span>{unit.label} ({unit.id})</span><strong>{unit.value}</strong></div>)}</div>
    {recentPairs.length>0&&<section className="utility-recent-conversions" aria-label="Recent conversion pairs"><strong>Recent pairs</strong><div>{recentPairs.map((pair,index)=>{const group=UNIT_CATEGORIES.find(item=>item.id===pair.category)!,source=group.units.find(unit=>unit.id===pair.from)!,target=group.units.find(unit=>unit.id===pair.to)!;return <button type="button" key={`${pair.category}:${pair.from}:${pair.to}:${index}`} aria-pressed={category===pair.category&&from===pair.from&&to===pair.to} onClick={()=>restorePair(pair)}>{source.label} → {target.label}</button>})}</div></section>}
  </section>;
}
