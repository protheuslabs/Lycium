"use client";

export function matchesUtilitySearch(query: string, ...fields: Array<string | undefined>): boolean {
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const text = fields.filter(Boolean).join(" ").toLocaleLowerCase();
  return terms.every(term => text.includes(term));
}

export function UtilityListSearch({ value, onChange, count, label }: {
  value: string; onChange: (value: string) => void; count: number; label: string;
}) {
  return <div className="utility-row-actions">
    <label className="utility-chem-field"><span>{label}</span><input type="search" value={value} onChange={event => onChange(event.target.value)} placeholder="Filter list…"/></label>
    {value && <><span role="status">{count} match{count === 1 ? "" : "es"}</span><button type="button" className="utility-chip" onClick={() => onChange("")}>Clear filter</button></>}
  </div>;
}
