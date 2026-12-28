import { jsonToCsv } from "./DataUtilityModel";

export type KpiDirection = "increase" | "decrease";
export type Kpi = { id: string; name: string; current: number; target: number; unit: string; direction?: KpiDirection };

export function isValidKpiTarget(value: number, direction: KpiDirection): boolean {
  return Number.isFinite(value) && (direction === "decrease" ? value >= 0 : value > 0);
}

export function kpiStatus(kpi: Kpi) {
  const decrease = kpi.direction === "decrease";
  const met = decrease ? kpi.current <= kpi.target : kpi.current >= kpi.target;
  const delta = Math.abs(kpi.current - kpi.target);
  const ratio = decrease ? (met ? 1 : kpi.target / kpi.current) : kpi.current / kpi.target;
  const percent = Math.round(ratio * 100);
  const percentText = Number.isFinite(percent) ? `${percent}%` : ">100%";
  const progress = Math.min(100, percent);
  const displayedDelta = delta > 0 && delta < 0.001 ? delta.toExponential(3) : delta.toLocaleString();
  const gapLabel = delta === 0 ? "Target met" : `${displayedDelta} ${kpi.unit} ${decrease ? (met ? "under limit" : "over limit") : (met ? "above target" : "remaining")}`.replace(/  +/g, " ");
  return { met, percentText, progress, gapLabel };
}

// Protect user-entered text fields from spreadsheet formula interpretation.
const safeText = (text: string) => /^[\s]*[=+\-@]|^[\t\r\n]/.test(text) ? "'" + text : text;
export function kpiSnapshotCsv(kpis: readonly Kpi[]): string {
  return jsonToCsv(JSON.stringify(kpis.map(kpi => {
    const { met, percentText } = kpiStatus(kpi);
    return { Metric: safeText(kpi.name), Current: kpi.current, Target: kpi.target, Unit: safeText(kpi.unit),
      Goal: kpi.direction === "decrease" ? "At most" : "At least", Attainment: percentText, Status: met ? "Met" : "Not met" };
  })));
}
