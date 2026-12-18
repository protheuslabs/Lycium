"use client";

import "./utilityRefinement.css";

import { UtilityCopyButton } from "./UtilityCopyButton";

import { useMemo, useState } from "react";
import { Dices } from "lucide-react";
import { probabilityAtLeast, rollDice, summarizeRolls, SUPPORTED_DICE_SIDES } from "./diceSimulatorModel";
import "./studentUtilities.css";
import "./dataTransformUtilities.css";
import "./decisionDiceRefinements.css";

const DICE = SUPPORTED_DICE_SIDES;

export function DiceSimulatorUtility() {
  const [sides, setSides] = useState<number>(20);
  const [countInput, setCountInput] = useState("2");
  const [modifierInput, setModifierInput] = useState("0");
  const [targetInput, setTargetInput] = useState("");
  const [lastRoll, setLastRoll] = useState<{ sides: number; values: number[]; modifier: number; target: number | null } | null>(null);
  const [history, setHistory] = useState<Array<{ sides: number; values: number[]; modifier: number; target: number | null }>>([]);
  const count = Number(countInput);
  const validCount = Number.isInteger(count) && count >= 1 && count <= 20;
  const modifier = Number(modifierInput);
  const validModifier = Number.isInteger(modifier) && modifier >= -100 && modifier <= 100;
  const target = targetInput === "" ? null : Number(targetInput);
  const validTarget = target === null || (Number.isInteger(target) && target >= 1 && target <= 2100);
  const validRoll = validCount && validModifier && validTarget;
  const chance = useMemo(() => validRoll && target !== null ? probabilityAtLeast(count, sides, target, modifier) : null, [validRoll, count, sides, target, modifier]);

  const performRoll = (rollCount: number, rollSides: number, rollModifier: number, rollTarget: number | null) => {
    const values = rollDice(rollCount, rollSides);
    const result = { sides: rollSides, values, modifier: rollModifier, target: rollTarget };
    setLastRoll(result); setHistory(previous => [result, ...previous].slice(0, 10));
  };

  const roll = () => { if (validRoll) performRoll(count, sides, modifier, target); };
  const repeatRoll = () => {
    if (!lastRoll) return;
    setSides(lastRoll.sides); setCountInput(String(lastRoll.values.length)); setModifierInput(String(lastRoll.modifier)); setTargetInput(lastRoll.target === null ? "" : String(lastRoll.target));
    performRoll(lastRoll.values.length, lastRoll.sides, lastRoll.modifier, lastRoll.target);
  };
  const summary = lastRoll ? summarizeRolls(lastRoll.values) : null;
  const sameDieHistory = history.filter(roll => roll.sides === sides).flatMap(roll => roll.values);
  const frequency = summarizeRolls(sameDieHistory);

  return (
    <div className="utility-chemistry utility-refined dice-simulator-workspace">
      <div className="utility-chip-row dice-options" role="group" aria-label="Choose die sides">
        {DICE.map((d) => (
          <button key={d} type="button" className="utility-chip" aria-pressed={sides === d} onClick={() => setSides(d)}>
            d{d}
          </button>
        ))}
      </div>
      <div className="utility-row-actions dice-roll-controls">
        <label className="utility-chem-field dice-count-input">
          <span>Dice</span>
          <input type="number" min={1} max={20} value={countInput} aria-label="Dice count" aria-invalid={!validCount} aria-describedby={!validCount ? "dice-count-error" : undefined} onChange={(e) => setCountInput(e.target.value)} />
        </label>
        <label className="utility-chem-field dice-extra-input"><span>Modifier</span><input type="number" min={-100} max={100} value={modifierInput} aria-label="Roll modifier" aria-invalid={!validModifier} onChange={(e) => setModifierInput(e.target.value)} /></label>
        <label className="utility-chem-field dice-extra-input"><span>Target <small>(optional)</small></span><input type="number" min={1} max={2100} value={targetInput} aria-label="Target score" aria-invalid={!validTarget} onChange={(e) => setTargetInput(e.target.value)} /></label>
        <button type="button" className="utility-primary-button" disabled={!validRoll} onClick={roll}>
          <Dices size={15} /> Roll {validCount ? `${count}d${sides}` : "dice"}
        </button>
      </div>
      {!validCount && <p id="dice-count-error" role="alert">Enter a whole number from 1 to 20.</p>}
      {!validModifier && <p role="alert">Modifier must be a whole number from −100 to 100.</p>}
      {!validTarget && <p role="alert">Target must be a whole number from 1 to 2,100.</p>}
      {chance !== null && <div className="utility-verdict" role="status"><strong>{(chance * 100).toFixed(2)}%</strong> chance to meet or exceed {target} with the current roll settings.</div>}
      {lastRoll && summary && <section className="dice-result" role="status" aria-label="Latest dice roll">
        <header><div><small>Latest roll · {lastRoll.values.length}d{lastRoll.sides}{lastRoll.modifier ? ` ${lastRoll.modifier > 0 ? "+" : "−"} ${Math.abs(lastRoll.modifier)}` : ""}</small><span>Adjusted total</span></div><strong className="dice-total">{summary.total + lastRoll.modifier}</strong><button type="button" className="utility-chip" onClick={repeatRoll}>Repeat roll</button></header>
        <div className="dice-roll-values" aria-label="Individual dice values">{lastRoll.values.map((value, index) => <span key={index}>{value}</span>)}</div>
        <div className="dice-result-details"><small>Dice sum {summary.total}{lastRoll.modifier ? ` ${lastRoll.modifier > 0 ? "+" : "−"} ${Math.abs(lastRoll.modifier)} modifier` : ""} · Average per die {summary.mean.toFixed(2)}</small>
          {lastRoll.target !== null && <strong className={summary.total + lastRoll.modifier >= lastRoll.target ? "is-success" : "is-short"}>{summary.total + lastRoll.modifier >= lastRoll.target ? `Success · meets target ${lastRoll.target}` : `Below target ${lastRoll.target}`}</strong>}
        </div>
      </section>}
      {lastRoll && summary && <button type="button" className="utility-chip" onClick={() => void navigator.clipboard.writeText(`${lastRoll.values.join(" + ")} ${lastRoll.modifier < 0 ? "−" : "+"} ${Math.abs(lastRoll.modifier)} = ${summary.total + lastRoll.modifier}`)}>Copy roll calculation</button>}
      {history.length > 0 && <UtilityCopyButton label="Copy roll history" text={history.map(roll => `${roll.values.length}d${roll.sides}: ${roll.values.join(", ")}; modifier ${roll.modifier}; total ${roll.values.reduce((a, b) => a + b, 0) + roll.modifier}${roll.target === null ? "" : `; target ${roll.target}`}`).join("\n")}/>}
      {frequency.frequencies.length > 0 && <section className="dice-history"><div className="utility-row-actions"><strong>Recent d{sides} results</strong><button type="button" className="utility-chip" onClick={() => setHistory([])}>Clear history</button></div><small>{sameDieHistory.length} dice across up to 10 rolls</small><div className="dice-frequency-list">{frequency.frequencies.map(({ face, count: occurrences }) => <div key={face}><span>d{sides} · {face}</span><meter min="0" max={sameDieHistory.length} value={occurrences} aria-label={`Face ${face}: ${occurrences} times`}/><strong>{occurrences}</strong></div>)}</div></section>}
    </div>
  );
}
