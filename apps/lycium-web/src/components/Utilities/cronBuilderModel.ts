type CronField = { values: Set<number>; wildcard: boolean };
export type ParsedCron = { fields: [CronField, CronField, CronField, CronField, CronField] };
const LIMITS = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 7]] as const;
const NAMES = ["Minute", "Hour", "Day of month", "Month", "Day of week"] as const;

function parseField(source: string, index: number): CronField {
  const [min, max] = LIMITS[index]!;
  const values = new Set<number>();
  const names = index === 3 ? ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"] : index === 4 ? ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] : [];
  const parseValue = (token: string) => /^\d+$/.test(token) ? Number(token) : names.includes(token.toLowerCase()) ? names.indexOf(token.toLowerCase()) + (index === 3 ? 1 : 0) : NaN;
  const parts = source.split(",");
  if (!source || parts.some(part => !part)) throw new Error(`${NAMES[index]} field is empty or contains an empty list item.`);
  for (const part of parts) {
    const segments = part.split("/");
    if (segments.length > 2) throw new Error(`${NAMES[index]} field has more than one step separator.`);
    const base = segments[0]!;
    const step = segments[1] === undefined ? 1 : Number(segments[1]);
    if ((segments[1] !== undefined && !/^\d+$/.test(segments[1])) || !Number.isInteger(step) || step < 1 || step > max - min + 1) throw new Error(`${NAMES[index]} step must be from 1 to ${max - min + 1}.`);
    let start: number, end: number;
    if (base === "*") { start = min; end = max; }
    else if (base.includes("-")) {
      const range = base.split("-");
      if (range.length !== 2 || !Number.isFinite(parseValue(range[0]!)) || !Number.isFinite(parseValue(range[1]!))) throw new Error(`${NAMES[index]} range must use numbers, such as 1-5.`);
      start = parseValue(range[0]!); end = parseValue(range[1]!);
    } else {
      if (!Number.isFinite(parseValue(base))) throw new Error(`${NAMES[index]} accepts numbers, *, lists, ranges, and steps.`);
      start = parseValue(base); end = segments[1] === undefined ? start : max;
    }
    if (start < min || end > max || start > end) throw new Error(`${NAMES[index]} values must be from ${min} to ${max}, with a valid ascending range.`);
    for (let value = start; value <= end; value += step) values.add(index === 4 && value === 7 ? 0 : value);
  }
  return { values, wildcard: parts.some(part => part.split("/")[0] === "*") };
}

export function parseCronExpression(expression: string): ParsedCron {
  const parts = expression.trim().split(/\s+/);
  if (parts.length !== 5) throw new Error("Use five fields: minute hour day-of-month month day-of-week.");
  return { fields: parts.map((part, index) => parseField(part, index)) as ParsedCron["fields"] };
}

export function cronMatches(date: Date, cron: ParsedCron): boolean {
  const [minute, hour, day, month, weekday] = cron.fields;
  if (!minute.values.has(date.getMinutes()) || !hour.values.has(date.getHours()) || !month.values.has(date.getMonth() + 1)) return false;
  return calendarMatches(date, day, month, weekday);
}

function calendarMatches(date: Date, day: CronField, month: CronField, weekday: CronField, utc = false): boolean {
  if (!month.values.has((utc ? date.getUTCMonth() : date.getMonth()) + 1)) return false;
  const dayMatch = day.values.has(utc ? date.getUTCDate() : date.getDate()), weekdayMatch = weekday.values.has(utc ? date.getUTCDay() : date.getDay());
  return !day.wildcard && !weekday.wildcard ? dayMatch || weekdayMatch : dayMatch && weekdayMatch;
}

export function nextCronOccurrences(expression: string, from = new Date(), count = 3, utc = false): Date[] {
  if (!Number.isInteger(count) || count < 1 || count > 5) throw new Error("Request between 1 and 5 upcoming times.");
  const cron = parseCronExpression(expression);
  const cursor = new Date(Math.floor(from.getTime() / 60_000) * 60_000 + 60_000);
  const limit = new Date(cursor);
  if (utc) limit.setUTCFullYear(limit.getUTCFullYear() + 5); else limit.setFullYear(limit.getFullYear() + 5);
  const [minuteField, hourField, dayField, monthField, weekdayField] = cron.fields;
  const minutes = [...minuteField.values].sort((a, b) => a - b);
  const hours = [...hourField.values].sort((a, b) => a - b);
  const upcoming: Date[] = [];
  const date = new Date(cursor);
  if (utc) date.setUTCHours(0, 0, 0, 0); else date.setHours(0, 0, 0, 0);
  while (date < limit && upcoming.length < count) {
    if (calendarMatches(date, dayField, monthField, weekdayField, utc)) {
      hourLoop: for (const hour of hours) for (const minute of minutes) {
        const candidate = new Date(date);
        if (utc) candidate.setUTCHours(hour, minute, 0, 0); else candidate.setHours(hour, minute, 0, 0);
        // Skip local times that do not exist during the spring DST jump.
        if ((utc ? candidate.getUTCHours() : candidate.getHours()) !== hour || (utc ? candidate.getUTCMinutes() : candidate.getMinutes()) !== minute || candidate < cursor || candidate >= limit) continue;
        upcoming.push(candidate);
        if (upcoming.length === count) break hourLoop;
      }
    }
    if (utc) { date.setUTCDate(date.getUTCDate() + 1); date.setUTCHours(0, 0, 0, 0); }
    else { date.setDate(date.getDate() + 1); date.setHours(0, 0, 0, 0); }
  }
  return upcoming;
}
