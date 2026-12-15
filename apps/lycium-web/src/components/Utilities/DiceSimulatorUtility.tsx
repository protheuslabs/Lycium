"use client";

import { useState } from "react";
import { Dices } from "lucide-react";
import { rollDice, summarizeRolls, SUPPORTED_DICE_SIDES } from "./diceSimulatorModel";
import "./studentUtilities.css";
import "./dataTransformUtilities.css";

const DICE = SUPPORTED_DICE_SIDES;

export function DiceSimulatorUtility() {
  const [sides, setSides] = useState<number>(20);
  const [countInput, setCountInput] = useState("2");
  const [lastRoll, setLastRoll] = useState<{ sides: number; values: number[] } | null>(null);
  const [history, setHistory] = useState<Array<{ sides: number; values: number[] }>>([]);
  const count = Number(countInput);
  const validCount = Number.isInteger(count) && count >= 1 && count <= 20;

  const roll = () => {
    if (!validCount) return;
    const values = rollDice(count, sides);
    const result = { sides, values };
    setLastRoll(result); setHistory(previous => [result, ...previous].slice(0, 10));
  };

  const summary = lastRoll ? summarizeRolls(lastRoll.values) : null;
  const sameDieHistory = history.filter(roll => roll.sides === sides).flatMap(roll => roll.values);
  const frequency = summarizeRolls(sameDieHistory);

  return (
    <div className="utility-chemistry dice-simulator-workspace">
      <div className="utility-chip-row dice-options" role="group" aria-label="Choose die sides">
        {DICE.map((d) => (
          <button key={d} type="button" className="utility-chip" aria-pressed={sides === d} onClick={() => setSides(d)}>
            d{d}
          </button>
        ))}
      </div>
      <div className="utility-row-actions">
        <label className="utility-chem-field dice-count-input">
          <span>Count</span>
          <input type="number" min={1} max={20} value={countInput} aria-label="Dice count" aria-invalid={!validCount} aria-describedby={!validCount ? "dice-count-error" : undefined} onChange={(e) => setCountInput(e.target.value)} />
        </label>
        <button type="button" className="utility-primary-button" disabled={!validCount} onClick={roll}>
          <Dices size={15} /> {validCount ? `Roll ${count}d${sides}` : "Roll"}
        </button>
      </div>
      {!validCount && <p id="dice-count-error" role="alert">Enter a whole number from 1 to 20.</p>}
      {lastRoll && summary && <section className="dice-result" role="status" aria-label="Latest dice roll"><small>Latest roll · {lastRoll.values.length}d{lastRoll.sides}</small><strong className="dice-total">{summary.total}</strong><div className="dice-roll-values" aria-label="Individual dice values">{lastRoll.values.map((value, index) => <span key={index}>{value}</span>)}</div><small>Average per die: {summary.mean.toFixed(2)}</small></section>}
      {frequency.frequencies.length > 0 && <section className="dice-history"><div className="utility-row-actions"><strong>Recent d{sides} results</strong><button type="button" className="utility-chip" onClick={() => setHistory([])}>Clear history</button></div><small>{sameDieHistory.length} dice across up to 10 rolls</small><div className="dice-frequency-list">{frequency.frequencies.map(({ face, count: occurrences }) => <div key={face}><span>d{sides} · {face}</span><meter min="0" max={sameDieHistory.length} value={occurrences} aria-label={`Face ${face}: ${occurrences} times`}/><strong>{occurrences}</strong></div>)}</div></section>}
    </div>
  );
}
