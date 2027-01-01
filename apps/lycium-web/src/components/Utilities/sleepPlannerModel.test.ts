import { expect, it } from "vitest";
import { calculateSleepEstimates } from "./sleepPlannerModel";

it("distinguishes missing time from explicit midnight and rolls days correctly", () => {
  expect(calculateSleepEstimates("wake", "", "15", "90")).toMatchObject({ cycles: [], error: "Enter a valid time to see estimates." });
  expect(calculateSleepEstimates("wake", "24:00", "15", "90").cycles).toEqual([]);
  expect(calculateSleepEstimates("wake", "00:00", "15", "90").cycles[0]).toMatchObject({ time: "2:45 PM", day: "Previous day" });
  expect(calculateSleepEstimates("bed", "23:30", "15", "90").cycles[0]).toMatchObject({ time: "8:45 AM", day: "Next day" });
});

it("validates draft parameters rather than implying defaults or clamping", () => {
  for (const invalid of ["", "-1", "61", "1.5"]) {
    expect(calculateSleepEstimates("wake", "07:00", invalid, "90").cycles).toEqual([]);
  }
  for (const invalid of ["", "69", "111", "88.5"]) {
    expect(calculateSleepEstimates("wake", "07:00", "0", invalid).cycles).toEqual([]);
  }
  expect(calculateSleepEstimates("wake", "07:00", "0", "90").cycles[0]).toMatchObject({ time: "10:00 PM", day: "Previous day", minutes: 540 });
});
