"use client";

import React, { useEffect, useMemo, useState } from "react";
import "./studentUtilities.css";
import "./sleepPlannerRefinements.css";

import { calculateSleepEstimates } from "./sleepPlannerModel";

export function SleepPlannerUtility() {
  const [mode, setMode] = useState<"wake" | "bed">("wake");
  const [timeStr, setTimeStr] = useState("07:00");
  const [fallAsleepMin, setFallAsleepMin] = useState("15");
  const [cycleLengthMin, setCycleLengthMin] = useState("90");
  const [minimumHours, setMinimumHours] = useState("all");
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => { setHydrated(true); }, []);

  const { cycles, error } = useMemo(() => calculateSleepEstimates(mode, timeStr, fallAsleepMin, cycleLengthMin), [mode, timeStr, fallAsleepMin, cycleLengthMin]);

  return (
    <div className="utility-chemistry sleep-planner">
        <div className="sleep-settings">
          <div className="sleep-mode" role="group" aria-label="Sleep calculation direction">
            <button
              type="button"
              disabled={!hydrated}
              aria-pressed={mode === "wake"}
              onClick={() => setMode("wake")}
              className={mode === "wake" ? "is-active" : ""}
            >
              I want to wake up at
            </button>
            <button
              type="button"
              disabled={!hydrated}
              aria-pressed={mode === "bed"}
              onClick={() => setMode("bed")}
              className={mode === "bed" ? "is-active" : ""}
            >
              I am going to bed at
            </button>
          </div>

          <label className="utility-chem-field"><span>{mode === "wake" ? "Target wake-up time" : "Bedtime"}</span><input
            type="time"
            aria-label={mode === "wake" ? "Target wake-up time" : "Bedtime"}
            value={timeStr}
            onChange={(e) => setTimeStr(e.target.value)}
          /></label>

          <label className="utility-chem-field"><span>Fall-asleep buffer (minutes)</span>
            <input
              type="number"
              min={0}
              max={60}
              value={fallAsleepMin}
              onChange={(e) => setFallAsleepMin(e.target.value)}
            />
          </label>
          <label className="utility-chem-field"><span>Assumed sleep-cycle length (minutes)</span><input aria-label="Assumed sleep-cycle length" type="number" min={70} max={110} step={1} value={cycleLengthMin} onChange={(event) => setCycleLengthMin(event.target.value)} /></label>
        </div>

        <label className="sleep-duration-filter"><span>Minimum estimated duration</span><select disabled={!hydrated} value={minimumHours} onChange={event => setMinimumHours(event.target.value)}><option value="all">Show all durations</option><option value="6">6 hours</option><option value="7">7 hours</option><option value="8">8 hours</option></select></label>
        <p className="sleep-estimate-note">Sleep cycles vary between people and across nights. Times below are estimates based on the cycle length you selected, not guaranteed sleep outcomes.</p>

        <section className="sleep-recommendations">
          <h3>
            {mode === "wake" ? "Estimated bedtimes" : "Estimated wake-up times"}
          </h3>
          {error && <p role="alert">{error}</p>}
          <div className="sleep-cycle-grid">
            {cycles.filter(c => minimumHours === "all" || c.minutes >= Number(minimumHours) * 60).map((c) => (
              <div
                key={c.cycles}
                className={`sleep-cycle-card${c.recommended ? " is-recommended" : ""}`}
              >
                <strong>{c.time}</strong><span>{c.day}</span>
                <span>{c.cycles} cycles · {c.hours} hours estimated</span>
                {c.recommended && (
                  <span className="sleep-recommended-badge">
                    Common duration
                  </span>
                )}
              </div>
            ))}
          </div>
          {!error && !cycles.some(c => minimumHours === "all" || c.minutes >= Number(minimumHours) * 60) && <p>No estimates meet this duration. Try a lower minimum.</p>}
        </section>
      </div>
  );
}
