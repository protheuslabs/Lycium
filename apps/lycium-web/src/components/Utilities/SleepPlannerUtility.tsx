"use client";

import React, { useEffect, useMemo, useState } from "react";
import "./studentUtilities.css";
import "./sleepPlannerRefinements.css";

function formatTime(totalMinutes: number): string {
  const norm = ((totalMinutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(norm / 60);
  const m = norm % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function SleepPlannerUtility() {
  const [mode, setMode] = useState<"wake" | "bed">("wake");
  const [timeStr, setTimeStr] = useState("07:00");
  const [fallAsleepMin, setFallAsleepMin] = useState(15);
  const [cycleLengthMin, setCycleLengthMin] = useState(90);
  const [minimumHours, setMinimumHours] = useState("all");
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("lycium-sleep-planner-v1") || "null") as { mode?: "wake" | "bed"; timeStr?: string; fallAsleepMin?: number; cycleLengthMin?: number; minimumHours?: string } | null;
      if (saved?.mode === "wake" || saved?.mode === "bed") setMode(saved.mode);
      if (saved?.timeStr) setTimeStr(saved.timeStr);
      if (typeof saved?.fallAsleepMin === "number") setFallAsleepMin(saved.fallAsleepMin);
      if (typeof saved?.cycleLengthMin === "number") setCycleLengthMin(saved.cycleLengthMin);
      if (saved?.minimumHours) setMinimumHours(saved.minimumHours);
    } catch { /* Keep defaults when saved settings are unreadable. */ }
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem("lycium-sleep-planner-v1", JSON.stringify({ mode, timeStr, fallAsleepMin, cycleLengthMin, minimumHours }));
  }, [cycleLengthMin, fallAsleepMin, hydrated, minimumHours, mode, timeStr]);

  const cycles = useMemo(() => {
    const [hh, mm] = timeStr.split(":").map((n) => parseInt(n, 10) || 0);
    const baseMin = hh * 60 + mm;
    const cycleCounts = [6, 5, 4, 3]; // 9h, 7.5h, 6h, 4.5h

    return cycleCounts.map((count) => {
      const sleepMin = count * cycleLengthMin;
      const targetMin =
        mode === "wake"
          ? baseMin - sleepMin - fallAsleepMin
          : baseMin + sleepMin + fallAsleepMin;
      return {
        cycles: count,
        hours: (sleepMin / 60).toFixed(1),
        inBed: ((sleepMin + fallAsleepMin) / 60).toFixed(1),
        time: formatTime(targetMin),
        day: targetMin < 0 ? "Previous day" : targetMin >= 1440 ? "Next day" : "Same day",
        recommended: count === 5 || count === 6,
      };
    });
  }, [mode, timeStr, fallAsleepMin, cycleLengthMin]);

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
              onChange={(e) => setFallAsleepMin(Math.max(0, parseInt(e.target.value, 10) || 0))}
            />
          </label>
          <label className="utility-chem-field"><span>Assumed sleep-cycle length (minutes)</span><input aria-label="Assumed sleep-cycle length" type="number" min={70} max={110} step={5} value={cycleLengthMin} onChange={(event) => setCycleLengthMin(Math.min(110, Math.max(70, parseInt(event.target.value, 10) || 90)))} /></label>
        </div>

        <label className="sleep-duration-filter"><span>Minimum estimated duration</span><select disabled={!hydrated} value={minimumHours} onChange={event => setMinimumHours(event.target.value)}><option value="all">Show all durations</option><option value="6">6 hours</option><option value="7">7 hours</option><option value="8">8 hours</option></select></label>
        <p className="sleep-estimate-note">Sleep cycles vary between people and across nights. Times below are estimates based on the cycle length you selected, not guaranteed sleep outcomes.</p>

        <section className="sleep-recommendations">
          <h3>
            {mode === "wake" ? "Estimated bedtimes" : "Estimated wake-up times"}
          </h3>
          <div className="sleep-cycle-grid">
            {cycles.filter(c => minimumHours === "all" || Number(c.hours) >= Number(minimumHours)).map((c) => (
              <div
                key={c.cycles}
                className={`sleep-cycle-card${c.recommended ? " is-recommended" : ""}`}
              >
                <strong>{c.time}</strong><span>{c.day}</span>
                <span>{c.cycles} cycles · {c.hours} hours asleep · {c.inBed} hours in bed</span>
                {c.recommended && (
                  <span className="sleep-recommended-badge">
                    Common duration
                  </span>
                )}
              </div>
            ))}
          </div>
          {!cycles.some(c => minimumHours === "all" || Number(c.hours) >= Number(minimumHours)) && <p>No estimates meet this duration. Try a lower minimum.</p>}
        </section>
      </div>
  );
}
