"use client";

import { useState } from "react";
import { Dices } from "lucide-react";
import "./studentUtilities.css";

const DICE = [4, 6, 8, 10, 12, 20, 100] as const;

export function DiceSimulatorUtility() {
  const [sides, setSides] = useState<number>(20);
  const [count, setCount] = useState(2);
  const [rolls, setRolls] = useState<number[]>([]);

  const roll = () => {
    const next = Array.from({ length: Math.max(1, Math.min(20, count)) }, () => Math.floor(Math.random() * sides) + 1);
    setRolls(next);
  };

  const sum = rolls.reduce((a, b) => a + b, 0);

  return (
    <div className="utility-chemistry">
      <div className="utility-chip-row">
        {DICE.map((d) => (
          <button key={d} type="button" className="utility-chip" aria-pressed={sides === d} onClick={() => setSides(d)}>
            d{d}
          </button>
        ))}
      </div>
      <div className="utility-row-actions">
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.84rem" }}>
          <span>Count</span>
          <input type="number" min={1} max={20} value={count} onChange={(e) => setCount(Number(e.target.value) || 1)} style={{ width: 60 }} />
        </label>
        <button type="button" className="utility-primary-button" onClick={roll}>
          <Dices size={15} /> Roll {count}d{sides}
        </button>
      </div>
      {rolls.length > 0 && (
        <div className="utility-verdict is-pass">
          Rolls: <strong>{rolls.join(", ")}</strong> · Total: <strong>{sum}</strong>
        </div>
      )}
    </div>
  );
}
