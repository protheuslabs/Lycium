"use client";

import { useState } from "react";
import { Shuffle } from "lucide-react";
import "./studentUtilities.css";

export function RandomPickerUtility() {
  const [raw, setRaw] = useState("Alex\nJordan\nSam\nMira\nDevon");
  const [picked, setPicked] = useState<string | null>(null);
  const [groupSize, setGroupSize] = useState(2);
  const [groups, setGroups] = useState<string[][]>([]);

  const items = raw.split(/\n+/).map((s) => s.trim()).filter(Boolean);

  const pickOne = () => {
    if (!items.length) return;
    setGroups([]);
    setPicked(items[Math.floor(Math.random() * items.length)] ?? null);
  };

  const makeGroups = () => {
    if (!items.length) return;
    setPicked(null);
    const shuffled = [...items];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
    }
    const size = Math.max(2, groupSize);
    const res: string[][] = [];
    for (let i = 0; i < shuffled.length; i += size) {
      res.push(shuffled.slice(i, i + size));
    }
    setGroups(res);
  };

  return (
    <div className="utility-chemistry">
      <label className="utility-chem-field">
        <span>Choices or names (one per line)</span>
        <textarea rows={5} value={raw} onChange={(e) => { setRaw(e.target.value); setPicked(null); setGroups([]); }} />
      </label>

      <div className="utility-row-actions" style={{ flexWrap: "wrap" }}>
        <button type="button" className="utility-primary-button" disabled={!items.length} onClick={pickOne}>
          <Shuffle size={14} /> Pick Random ({items.length})
        </button>
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.84rem" }}>
          <span>Group size</span>
          <input type="number" min={2} max={12} value={groupSize} onChange={(e) => setGroupSize(Number(e.target.value) || 2)} style={{ width: 56 }} />
        </label>
        <button type="button" className="utility-chip" disabled={items.length < 2} onClick={makeGroups}>Split into groups</button>
      </div>

      {picked && <div className="utility-verdict is-pass">Selected: <strong>{picked}</strong> <button type="button" className="utility-chip" onClick={() => {
        const lines = raw.split(/\n+/).map(s => s.trim()).filter(Boolean);
        const index = lines.indexOf(picked); if (index >= 0) lines.splice(index, 1);
        setRaw(lines.join("\n")); setPicked(null); setGroups([]);
      }}>Remove selected</button></div>}
      {groups.length > 0 && (
        <div className="utility-subgrid">
          {groups.map((g, idx) => (
            <div key={idx} className="utility-list-card">
              <strong>Group {idx + 1}</strong>
              <small>{g.join(", ")}</small>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
