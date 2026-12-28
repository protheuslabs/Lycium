export type ExtractedSyllabusKind = "exam" | "deadline" | "study";

export type SyllabusItem = {
  id: string;
  title: string;
  dateIso: string; // YYYY-MM-DD
  kind: ExtractedSyllabusKind;
  weightPercent: number | null;
  sourceLine: string;
};

export type SyllabusSummary = {
  items: SyllabusItem[];
  totalWeightPercent: number;
  weeklyLoad: Array<{ weekStartIso: string; count: number; totalWeight: number }>;
};

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};

function pad2(n: number) { return String(n).padStart(2, "0"); }

function formatIso(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (dt.getUTCMonth() + 1 !== month || dt.getUTCDate() !== day) return null;
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function classifySyllabusKind(line: string): ExtractedSyllabusKind {
  if (/\b(?:exam|midterm|final|quiz|test)\b/i.test(line)) return "exam";
  if (/\b(?:review|reading|seminar|lecture|recitation|workshop)\b/i.test(line)) return "study";
  return "deadline";
}

function extractDateFromLine(line: string, defaultYear: number): { dateIso: string; matchedText: string } | null {
  const isoMatch = line.match(/\b(20\d{2})-(0?[1-9]|1[0-2])-(0?[1-9]|[12]\d|3[01])\b/);
  if (isoMatch) {
    const dateIso = formatIso(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
    if (dateIso) return { dateIso, matchedText: isoMatch[0] };
  }
  const monthNameMatch = line.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(20\d{2}))?\b/i,
  );
  if (monthNameMatch) {
    const monthNum = MONTHS[monthNameMatch[1]!.toLowerCase()];
    const dayNum = Number(monthNameMatch[2]);
    const yr = monthNameMatch[3] ? Number(monthNameMatch[3]) : defaultYear;
    const dateIso = monthNum ? formatIso(yr, monthNum, dayNum) : null;
    if (dateIso) return { dateIso, matchedText: monthNameMatch[0] };
  }
  const slashMatch = line.match(/\b(0?[1-9]|1[0-2])\/(0?[1-9]|[12]\d|3[01])(?:\/(20\d{2}|\d{2}))?\b/);
  if (slashMatch) {
    const rawYear = slashMatch[3];
    const yr = rawYear ? (rawYear.length === 2 ? 2000 + Number(rawYear) : Number(rawYear)) : defaultYear;
    const dateIso = formatIso(yr, Number(slashMatch[1]), Number(slashMatch[2]));
    if (dateIso) return { dateIso, matchedText: slashMatch[0] };
  }
  return null;
}

function getWeekMondayIso(dateIso: string): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  const offset = (dt.getUTCDay() + 6) % 7;
  dt.setUTCDate(dt.getUTCDate() - offset);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function extractSyllabusSchedule(rawText: string, defaultYear = new Date().getFullYear()): SyllabusSummary {
  const lines = rawText.replace(/\r\n?/g, "\n").split("\n").map(l => l.trim()).filter(Boolean);
  const items: SyllabusItem[] = [];

  lines.forEach((line, index) => {
    const dateHit = extractDateFromLine(line, defaultYear);
    if (!dateHit) return;
    const weightMatch = line.match(/(\d+(?:\.\d+)?)\s*%/);
    const weightPercent = weightMatch ? Number(weightMatch[1]) : null;
    let title = line
      .replace(dateHit.matchedText, "")
      .replace(/\(?\s*\d+(?:\.\d+)?\s*%\s*\)?/g, "")
      .replace(/^[-–—:|•*\s]+|[-–—:|•*\s]+$/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();
    if (!title) title = `Course milestone ${items.length + 1}`;
    items.push({
      id: `syl-${index}-${dateHit.dateIso}`,
      title: title.slice(0, 100),
      dateIso: dateHit.dateIso,
      kind: classifySyllabusKind(line),
      weightPercent,
      sourceLine: line,
    });
  });

  items.sort((a, b) => a.dateIso.localeCompare(b.dateIso));
  const totalWeightPercent = items.reduce((sum, item) => sum + (item.weightPercent ?? 0), 0);
  const weekMap = new Map<string, { count: number; totalWeight: number }>();
  for (const item of items) {
    const wk = getWeekMondayIso(item.dateIso);
    const curr = weekMap.get(wk) ?? { count: 0, totalWeight: 0 };
    curr.count += 1;
    curr.totalWeight += item.weightPercent ?? 0;
    weekMap.set(wk, curr);
  }
  const weeklyLoad = Array.from(weekMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([weekStartIso, stats]) => ({ weekStartIso, ...stats }));

  return { items, totalWeightPercent, weeklyLoad };
}

export function validSyllabusItem(item: Pick<SyllabusItem, "title" | "dateIso">): boolean {
  const match = /^([1-9]\d{3})-(\d{2})-(\d{2})$/.exec(item.dateIso);
  return Boolean(item.title.trim() && match && formatIso(Number(match[1]), Number(match[2]), Number(match[3])) === item.dateIso);
}

function escapeCalendarText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\r\n?|\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
}

function foldCalendarLine(line: string): string {
  const encoder = new TextEncoder();
  let folded = "";
  let octets = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (octets + size > 75) { folded += "\r\n "; octets = 1; }
    folded += character;
    octets += size;
  }
  return folded;
}

export function buildSyllabusIcs(items: readonly SyllabusItem[], courseName = "Course Schedule", now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const events = items.map(item => {
    if (!validSyllabusItem(item)) throw new Error("Each selected milestone requires a valid date and title.");
    const compactDate = item.dateIso.replace(/-/g, "");
    const summary = escapeCalendarText(`${courseName}: ${item.title}${item.weightPercent !== null ? ` (${item.weightPercent}%)` : ""}`);
    return [
      "BEGIN:VEVENT",
      `UID:${encodeURIComponent(courseName)}-${encodeURIComponent(item.id)}@lycium.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compactDate}`,
      `SUMMARY:${summary}`,
      "END:VEVENT",
    ].map(foldCalendarLine).join("\r\n");
  });
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Lycium//Syllabus Extractor//EN", ...events, "END:VCALENDAR", ""].join("\r\n");
}
