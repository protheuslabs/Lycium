export type SleepDirection = "wake" | "bed";

function formatTime(totalMinutes: number): string {
  const norm = ((totalMinutes % 1440) + 1440) % 1440;
  const h24 = Math.floor(norm / 60);
  const m = norm % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function calculateSleepEstimates(mode: SleepDirection, time: string, buffer: string, length: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59)
    return { error: "Enter a valid time to see estimates.", cycles: [] };
  const delay = Number(buffer), cycleLength = Number(length);
  if (!buffer.trim() || !Number.isInteger(delay) || delay < 0 || delay > 60)
    return { error: "Enter a whole-number fall-asleep buffer from 0–60 minutes.", cycles: [] };
  if (!length.trim() || !Number.isInteger(cycleLength) || cycleLength < 70 || cycleLength > 110)
    return { error: "Enter a whole-number sleep-cycle length from 70–110 minutes.", cycles: [] };
  const baseMin = Number(match[1]) * 60 + Number(match[2]);
  return { error: "", cycles: [6, 5, 4, 3].map(count => {
    const sleepMin = count * cycleLength;
    const targetMin = mode === "wake" ? baseMin - sleepMin - delay : baseMin + sleepMin + delay;
    return {
      cycles: count, hours: (sleepMin / 60).toFixed(1), minutes: sleepMin,
      time: formatTime(targetMin),
      day: targetMin < 0 ? "Previous day" : targetMin >= 1440 ? "Next day" : "Same day",
      recommended: count === 5 || count === 6,
    };
  }) };
}
