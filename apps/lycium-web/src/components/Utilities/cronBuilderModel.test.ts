import { describe, expect, it } from "vitest";
import { nextCronOccurrences, parseCronExpression } from "./cronBuilderModel";

describe("cron builder model", () => {
  it("validates lists, ranges, steps and field bounds", () => {
    expect(parseCronExpression("*/15 9-17 * * 1-5").fields[0]?.values.size).toBe(4);
    expect(() => parseCronExpression("60 * * * *")).toThrow(/Minute values/);
    expect(() => parseCronExpression("*/0 * * * *")).toThrow(/step/);
    expect(() => parseCronExpression("* * * *")).toThrow(/five fields/);
  });
  it("computes deterministic upcoming local run times", () => {
    const start = new Date(2026, 11, 14, 8, 59, 30);
    expect(nextCronOccurrences("0 9 * * 1-5", start, 2).map(date => [date.getDate(), date.getHours(), date.getMinutes()])).toEqual([[14, 9, 0], [15, 9, 0]]);
  });
  it("uses standard OR semantics when both calendar day fields are restricted", () => {
    const run = nextCronOccurrences("0 9 15 * 1", new Date(2026, 11, 14, 10, 0), 1)[0]!;
    expect(run.getDate()).toBe(15);
  });
  it("finds less frequent schedules across leap years", () => {
    const run = nextCronOccurrences("0 0 29 2 *", new Date(2027, 0, 1), 1)[0]!;
    expect([run.getFullYear(), run.getMonth() + 1, run.getDate()]).toEqual([2028, 2, 29]);
  });
});

it("accepts case-insensitive month and weekday names, including ranges and lists", () => {
  const cron = parseCronExpression("0 9 * jan,Mar MON-FRI");
  expect([...cron.fields[3].values]).toEqual([1, 3]);
  expect([...cron.fields[4].values]).toEqual([1, 2, 3, 4, 5]);
  const next = nextCronOccurrences("0 9 * JAN MON", new Date(2027, 0, 1), 1)[0]!;
  expect([next.getMonth(), next.getDay(), next.getHours()]).toEqual([0, 1, 9]);
  expect(() => parseCronExpression("0 9 * JAM MON")).toThrow();
  expect(() => parseCronExpression("MON 9 * JAN *")).toThrow();
});

it("rejects nondecimal cron steps", () => {
  for (const step of ["1e1", "0x2", "+2", "2.0"]) expect(() => parseCronExpression(`*/${step} * * * *`)).toThrow(/step/);
});
it("computes UTC schedules using the UTC calendar, not a local display conversion", () => {
  expect(nextCronOccurrences("0 9 * JAN MON", new Date("2027-01-04T08:59:20Z"), 2, true).map(t => t.toISOString())).toEqual(["2027-01-04T09:00:00.000Z", "2027-01-11T09:00:00.000Z"]);
});
