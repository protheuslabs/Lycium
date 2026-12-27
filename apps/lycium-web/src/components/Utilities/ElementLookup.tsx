"use client";

import { useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { elements, searchElements, type ChemicalElement } from "../../chemistry-core";
import PeriodicElementTile from "../PeriodicTable/PeriodicElementTile";
import type { UtilityComponentProps } from "./utilityRegistry";

function matchExact(query: string): ChemicalElement | null {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return null;
  return elements.find(element => element.symbol.toLowerCase() === normalized || element.name.toLowerCase() === normalized || String(element.atomicNumber) === normalized) ?? null;
}

export default function ElementLookup({ initialInput = "", onResult }: UtilityComponentProps) {
  const searchId = `element-lookup-search-${useId()}`;
  const [query, setQuery] = useState(initialInput);
  const [selected, setSelected] = useState<ChemicalElement>(() => matchExact(initialInput) ?? elements[7]!);
  const matches = useMemo(() => {
    const exact = matchExact(query);
    return (exact ? [exact, ...searchElements(query).filter(element => element.symbol !== exact.symbol)] : searchElements(query)).slice(0, 8);
  }, [query]);
  const choose = (element: ChemicalElement) => { setSelected(element); setQuery(element.symbol); onResult?.(element.symbol); };
  useEffect(() => {
    if (!initialInput) return;
    setQuery(initialInput);
    const exact = matchExact(initialInput);
    if (exact) setSelected(exact);
  }, [initialInput]);
  return <section className="utility-element-lookup" aria-label="Element lookup">
    <label className="utility-field-label" htmlFor={searchId}>Find an element</label>
    <div className="utility-element-search"><Search size={17}/><input id={searchId} aria-label="Search by element name, symbol, or atomic number" value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && query.trim() && matches.length) { event.preventDefault(); choose(matches[0]!); } }} placeholder="Name, symbol, or atomic number" /></div>
    {query && <div className="utility-element-matches" role="listbox" aria-label="Matching elements">{matches.map(element=><button role="option" aria-selected={selected.symbol===element.symbol} type="button" key={element.symbol} onClick={()=>choose(element)}><b>{element.symbol}</b><span>{element.name}</span><small>{element.atomicNumber}</small></button>)}{!matches.length&&<p>No element matches that search.</p>}</div>}
    <article className="utility-element-card"><PeriodicElementTile element={selected} footer="none" interactive={false}/><div><p className="utility-element-category">{selected.familyLabel}</p><h3>{selected.name}</h3><small>Selected element · choose a match or press Enter to update.</small><p>Atomic number <strong>{selected.atomicNumber}</strong></p><p>Atomic weight <strong>{selected.atomicWeight.display} u</strong></p><p>Group <strong>{selected.group ?? "—"}</strong> · Period <strong>{selected.period}</strong></p><p>Electron configuration <strong className="utility-electron-configuration">{selected.electronConfiguration}</strong></p></div></article>
    <div className="utility-element-actions"><Link className="utility-full-tool-link" href={`/tools/atom?element=${encodeURIComponent(selected.symbol)}`}>Explore in Atom Studio <ArrowRight size={16}/></Link><Link className="utility-full-tool-link" href="/tools/periodic-table">Open Periodic Table <ArrowRight size={16}/></Link></div>
  </section>;
}
