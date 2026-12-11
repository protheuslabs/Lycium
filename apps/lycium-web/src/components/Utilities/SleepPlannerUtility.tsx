"use client";

import { useMemo, useState } from "react";
import "./studentUtilities.css";

function fmtMinutes(totalMin: number): string {
  const m = ((totalMin % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const mins = m % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mins).padStart(2, "0")} ${suffix}`;
}

export function SleepPlannerUtility() {
  const [wakeTime, setWakeTime] = useState("07:00");
  const [fallAsleepMin, setFallAsleepMin] = useState(15);

  const bedtimes = useMemo(() => {
    const [hStr, mStr] = wakeTime.split(":");
    const wakeMin = (Number(hStr) || 0) * 60 + (Number(mStr) || 0);
    return [6, 5, 4].map((cycles) => ({
      cycles,
      hours: (cycles * 90) / 60,
      bedtime: fmtMinutes(wakeMin - cycles * 90 - fallAsleepMin),
    }));
  }, [wakeTime, fallAsleepMin]);

  return (
    <div className="utility-chemistry">
      <div className="utility-subgrid">
        <label className="utility-chem-field"><span>Wake-up time</span><input type="time" value={wakeTime} onChange={(e) => setWakeTime(e.target.value)} /></label>
        <label className="utility-chem-field"><span>Fall-asleep buffer (min)</span><input type="number" min={0} max={60} value={fallAsleepMin} onChange={(e) => setFallAsleepMin(Number(e.target.value) || 0)} /></label>
      </div>

      <div className="utility-list-card">
        <small>Recommended bedtimes (90-minute sleep cycles):</small>
        {bedtimes.map((b) => (
          <div key={b.cycles} className="utility-list-row">
            <strong>{b.bedtime}</strong>
            <span>{b.hours} hrs ({b.cycles} cycles)</span>
          </div>
        ))}
      </div>
    </div>
  );
}
