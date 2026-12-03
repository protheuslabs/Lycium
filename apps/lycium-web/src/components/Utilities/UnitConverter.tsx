"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { ArrowDownUp, Copy } from "lucide-react";
import { convertUnits, formatUtilityNumber, UNIT_CATEGORIES, type UnitCategory } from "./utilityModel";
import type { UtilityComponentProps } from "./utilityRegistry";

export default function UnitConverter({ initialInput = "1", initialCategory = "length", onResult }: UtilityComponentProps) {
  const instanceId = useId();
  const [category, setCategory] = useState<UnitCategory>(initialCategory);
  const [value, setValue] = useState(initialInput);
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
    const units = UNIT_CATEGORIES.find(item => item.id === category)!.units;
    setFrom(units[0]!.id); setTo(units[1]?.id ?? units[0]!.id);
  }, [category]);
  useEffect(() => { setValue(initialInput); }, [initialInput]);
  useEffect(() => { if (initialCategory) setCategory(initialCategory); }, [initialCategory]);

  const selectStyles = { backgroundColor: "var(--lycium-color-surface-raised)", color: "var(--lycium-color-text)" };
  return <section className="utility-converter" aria-label="Unit converter">
    <label className="utility-field-label" htmlFor={`unit-converter-category-${instanceId}`}>Measurement</label>
    <select id={`unit-converter-category-${instanceId}`} value={category} style={selectStyles} onChange={event => setCategory(event.target.value as UnitCategory)}>{UNIT_CATEGORIES.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select>
    <div className="utility-converter-units"><label><span className="utility-field-label">From</span><input aria-label="Value to convert" type="number" value={value} onChange={event => setValue(event.target.value)} placeholder="Enter a value"/><select aria-label="Convert from" value={from} style={selectStyles} onChange={event => setFrom(event.target.value)}>{selected.units.map(unit=><option key={unit.id} value={unit.id}>{unit.label} ({unit.id})</option>)}</select></label><button type="button" className="utility-swap-button" aria-label="Swap units" title="Swap units" onClick={() => {setFrom(to);setTo(from)}}><ArrowDownUp size={17}/></button><label><span className="utility-field-label">To</span><input aria-label="Converted value" type="number" value={result === null ? "" : String(result)} onChange={event => { const next = event.target.value; if (!next.trim()) { setValue(""); return; } const number = Number(next); if (Number.isFinite(number)) setValue(String(convertUnits(number, category, to, from))); }} placeholder="Result"/><select aria-label="Convert to" value={to} style={selectStyles} onChange={event => setTo(event.target.value)}>{selected.units.map(unit=><option key={unit.id} value={unit.id}>{unit.label} ({unit.id})</option>)}</select></label></div>
    <div className="utility-conversion-result" aria-live="polite">{result === null ? <span>Enter a valid number to convert.</span> : <><div><small>Conversion factor</small><output>{conversionSample}</output></div><button type="button" aria-label="Copy converted value" title="Copy result" onClick={() => { void navigator.clipboard?.writeText(String(result)); onResult?.(String(result)); }}><Copy size={16}/></button></>}</div>
  </section>;
}
