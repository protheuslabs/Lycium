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
