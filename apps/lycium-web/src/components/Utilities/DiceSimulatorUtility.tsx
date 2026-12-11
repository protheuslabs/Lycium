"use client";

import { useState } from "react";
import { Dices } from "lucide-react";
import "./studentUtilities.css";

const DICE = [4, 6, 8, 10, 12, 20, 100] as const;

export function DiceSimulatorUtility() {
  const [sides, setSides] = useState<number>(20);
  const [countInput, setCountInput] = useState("2");
  const [lastRoll, setLastRoll] = useState<{ sides: number; values: number[] } | null>(null);
  const count = Number(countInput);
  const validCount = Number.isInteger(count) && count >= 1 && count <= 20;

  const roll = () => {
    if (!validCount) return;
    const values = Array.from({ length: count }, () => Math.floor(Math.random() * sides) + 1);
    setLastRoll({ sides, values });
  };

  const sum = lastRoll?.values.reduce((a, b) => a + b, 0);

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
          <input type="number" min={1} max={20} value={countInput} aria-invalid={!validCount} aria-describedby={!validCount ? "dice-count-error" : undefined} onChange={(e) => setCountInput(e.target.value)} style={{ width: 60 }} />
        </label>
        <button type="button" className="utility-primary-button" disabled={!validCount} onClick={roll}>
          <Dices size={15} /> {validCount ? `Roll ${count}d${sides}` : "Roll"}
        </button>
      </div>
      {!validCount && <p id="dice-count-error">Enter a whole number from 1 to 20.</p>}
      {lastRoll && (
        <div className="utility-verdict is-pass" role="status">
          Last roll: {lastRoll.values.length}d{lastRoll.sides} · Rolls: <strong>{lastRoll.values.join(", ")}</strong> · Total: <strong>{sum}</strong>
        </div>
      )}
    </div>
  );
}
