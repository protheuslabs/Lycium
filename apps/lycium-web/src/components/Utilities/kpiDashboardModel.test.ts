import { describe, expect, it } from "vitest";
import { isValidKpiTarget, kpiSnapshotCsv, kpiStatus, type Kpi } from "./kpiDashboardModel";
import { csvToJson } from "./DataUtilityModel";

const kpi: Kpi = { id: "test", name: "Wait time", current: 15, target: 10, unit: "min" };
describe("KPI goals and CSV", () => {
  it("preserves higher-is-better defaults", () => {
    expect(kpiStatus(kpi)).toMatchObject({ met: true, percentText: "150%", progress: 100, gapLabel: "5 min above target" });
    expect(isValidKpiTarget(0, "increase")).toBe(false);
  });
  it("interprets a maximum with zero support and no false success", () => {
    expect(kpiStatus({ ...kpi, direction: "decrease" })).toMatchObject({ met: false, percentText: "67%", progress: 67, gapLabel: "5 min over limit" });
    expect(kpiStatus({ ...kpi, direction: "decrease", current: 0, target: 0 })).toMatchObject({ met: true, percentText: "100%" });
    expect(kpiStatus({ ...kpi, direction: "decrease", target: 0 })).toMatchObject({ met: false, percentText: "0%" });
    expect(isValidKpiTarget(0, "decrease")).toBe(true);
  });
  it("uses the same result for the snapshot, and neutralizes formula-like input", () => {
    const csv = kpiSnapshotCsv([{ ...kpi, name: "=example", unit: 'min, "h"', direction: "decrease" }]);
    expect(JSON.parse(csvToJson(csv))).toEqual([{ Metric: "'=example", Current: "15", Target: "10", Unit: 'min, "h"', Goal: "At most", Attainment: "67%", Status: "Not met" }]);
  });
});

it("does not round a nonzero small remaining gap down to zero", () => {
  const result = kpiStatus({ ...kpi, current: 0.0001, target: 0.0002 });
  expect(result.met).toBe(false);
  expect(result.gapLabel).toContain("1.000e-4");
});
