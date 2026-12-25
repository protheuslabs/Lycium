export type TimezoneParticipant = {
  id: string;
  label: string;
  timeZone: string;
  startHour: number; // 0..23 inclusive local working start
  endHour: number;   // 0..23 inclusive local working end
};

export type TimezoneSlotCell = {
  participantId: string;
  localHour: number;
  localLabel: string;
  weekday: string;
  available: boolean;
};

export type OverlapHourRow = {
  utcHour: number;
  allAvailable: boolean;
  availableCount: number;
  cells: TimezoneSlotCell[];
};

export type OverlapWindow = {
  startUtcHour: number;
  endUtcHour: number;
  durationHours: number;
  summaryLines: string[];
};

export const COMMON_TIMEZONES = [
  "America/Los_Angeles",
  "America/Denver",
  "America/Chicago",
  "America/New_York",
  "America/Sao_Paulo",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Africa/Lagos",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
  "Pacific/Auckland",
] as const;

export function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function formatInZone(date: Date, timeZone: string): { hour: number; minute: number; label: string; weekday: string } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
  const rawHour = Number(map.hour ?? "0") % 24;
  const minute = map.minute ?? "00";
  const ampmHour = rawHour % 12 === 0 ? 12 : rawHour % 12;
  const suffix = rawHour < 12 ? "AM" : "PM";
  return {
    hour: rawHour,
    minute: Number(minute),
    label: `${ampmHour}:${minute} ${suffix}`,
    weekday: map.weekday ?? "",
  };
}

function isHourInWindow(hour: number, minute: number, startHour: number, endHour: number): boolean {
  const localMinutes = hour * 60 + minute;
  const start = startHour * 60, end = endHour * 60;
  if (start <= end) return localMinutes >= start && localMinutes <= end;
  return localMinutes >= start || localMinutes <= end;
}

export function computeTimezoneOverlap(
  participants: readonly TimezoneParticipant[],
  dateIso: string,
): { rows: OverlapHourRow[]; windows: OverlapWindow[] } {
  if (!participants.length) return { rows: [], windows: [] };
  const date = new Date(dateIso + "T00:00:00Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== dateIso) throw new Error("Choose a valid meeting date.");
  if (participants.some(person => !isValidTimeZone(person.timeZone))) throw new Error("Enter a valid IANA time zone for each member.");
  if (participants.some(person => [person.startHour, person.endHour].some(hour => !Number.isInteger(hour) || hour < 0 || hour > 23))) throw new Error("Enter whole availability hours from 0 to 23 for each member.");

  const rows: OverlapHourRow[] = Array.from({ length: 24 }, (_, utcHour) => {
    const instant = new Date(date.getTime() + utcHour * 3_600_000);
    const cells: TimezoneSlotCell[] = participants.map(person => {
      const info = formatInZone(instant, person.timeZone);
      const available = isHourInWindow(info.hour, info.minute, person.startHour, person.endHour);
      return {
        participantId: person.id,
        localHour: info.hour,
        localLabel: info.label,
        weekday: info.weekday,
        available,
      };
    });
    const availableCount = cells.filter(c => c.available).length;
    return {
      utcHour,
      allAvailable: availableCount === participants.length,
      availableCount,
      cells,
    };
  });

  const windows: OverlapWindow[] = [];
  let runStart = -1;
  for (let h = 0; h <= 24; h += 1) {
    const ok = h < 24 && rows[h]!.allAvailable;
    if (ok && runStart < 0) runStart = h;
    else if (!ok && runStart >= 0) {
      const endH = h - 1;
      const startRow = rows[runStart]!;
      const endRow = rows[endH]!;
      const summaryLines = participants.map((person, idx) => {
        const sCell = startRow.cells[idx]!;
        const eCell = endRow.cells[idx]!;
        const range = runStart === endH ? `${sCell.weekday} ${sCell.localLabel}` : `${sCell.weekday} ${sCell.localLabel} – ${eCell.weekday} ${eCell.localLabel}`;
        return `${person.label}: ${range} (${person.timeZone})`;
      });
      windows.push({
        startUtcHour: runStart,
        endUtcHour: endH,
        durationHours: endH - runStart + 1,
        summaryLines,
      });
      runStart = -1;
    }
  }
  return { rows, windows };
}
