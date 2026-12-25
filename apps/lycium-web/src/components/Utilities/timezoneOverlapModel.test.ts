import { describe, expect, it } from "vitest";
import { computeTimezoneOverlap } from "./timezoneOverlapModel";

describe("timezone overlap model", () => {
  it("finds mutual awake/working windows across timezones using Intl offsets", () => {
    const { rows, windows } = computeTimezoneOverlap(
      [
        { id: "la", label: "LA", timeZone: "America/Los_Angeles", startHour: 9, endHour: 17 },
        { id: "ny", label: "NY", timeZone: "America/New_York", startHour: 9, endHour: 17 },
      ],
      "2026-01-15", // Jan PST = UTC-8, EST = UTC-5 -> overlap is 9am..2pm PST = 17..22 UTC
    );
    expect(rows).toHaveLength(24);
    expect(windows).toHaveLength(1);
    expect(windows[0]?.startUtcHour).toBe(17);
    expect(windows[0]?.endUtcHour).toBe(22);
    expect(windows[0]?.durationHours).toBe(6);
  });
});

it("rejects overflow dates and missing or fractional availability instead of inventing a slot", () => {
  const a = {id:"a",label:"A",timeZone:"America/Los_Angeles",startHour:0,endHour:23};
  expect(() => computeTimezoneOverlap([a],"2026-02-30")).toThrow(/valid meeting date/);
  expect(() => computeTimezoneOverlap([{...a,startHour:NaN}],"2026-12-12")).toThrow(/whole availability/);
  expect(() => computeTimezoneOverlap([{...a,startHour:1.5}],"2026-12-12")).toThrow(/whole availability/);
  expect(computeTimezoneOverlap([a],"2026-12-12").windows[0]?.summaryLines[0]).toMatch(/Fri .* – Sat .*America\/Los_Angeles/);
});

it("respects exact local end times in fractional-offset zones, including overnight windows", () => {
  const person = { id: "a", label: "Kolkata", timeZone: "Asia/Kolkata", startHour: 9, endHour: 17 };
  const { rows } = computeTimezoneOverlap([person], "2026-12-24");
  expect(rows[4]?.cells[0]?.available).toBe(true); // 09:30
  expect(rows[11]?.cells[0]?.available).toBe(true); // 16:30
  expect(rows[12]?.cells[0]?.available).toBe(false); // 17:30
  const overnight = computeTimezoneOverlap([{ ...person, startHour: 22, endHour: 2 }], "2026-12-24");
  expect(overnight.rows[17]?.cells[0]?.available).toBe(true); // 22:30
  expect(overnight.rows[20]?.cells[0]?.available).toBe(true); // 01:30
  expect(overnight.rows[21]?.cells[0]?.available).toBe(false); // 02:30
});
