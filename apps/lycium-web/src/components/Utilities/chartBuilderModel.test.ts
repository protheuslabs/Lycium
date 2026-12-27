import { describe, expect, it } from "vitest";
import { chartScale, parseChartData } from "./chartBuilderModel";
describe("chart builder data and signed scale", () => {
  it("accepts a quoted label and header without losing signed or zero values", () => {
    expect(parseChartData('Label,Value\n"Jan, North",-10\nFeb,0\nMar,10')).toEqual({ points: [{ label: "Jan, North", value: -10 }, { label: "Feb", value: 0 }, { label: "Mar", value: 10 }], error: "" });
  });
  it("rejects blank and malformed numbers rather than silently plotting zero", () => {
    expect(parseChartData("A,\nB,2").error).toContain("row 1");
    expect(parseChartData('A,2\n"invalid').error).toBeTruthy();
  });
  it("keeps all negative and positive values finite, above/below zero", () => {
    const scale = chartScale([{label:"low",value:-1e308},{label:"high",value:1e308}]);
    expect(scale.y(-1e308)).toBe(160); expect(scale.zero).toBe(100); expect(scale.y(1e308)).toBe(40);
    expect(chartScale([{label:"low",value:-2}]).zero).toBe(40);
  });
});
