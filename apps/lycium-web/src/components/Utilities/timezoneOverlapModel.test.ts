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
