import { describe, expect, it } from "vitest";
import { adjustForInflation, analyzeLinearData, calculateRoi, csvToJson, generateDataset, jsonToCsv, parseCsv } from "./DataUtilityModel";

describe("finance and data utility models", () => {
  it("calculates simple ROI with loss support and validates its denominator", () => {
    expect(calculateRoi(100, 125)).toEqual({ profit: 25, percent: 25 });
    expect(calculateRoi(100, 75).percent).toBe(-25);
    expect(() => calculateRoi(0, 10)).toThrow();
  });

  it("adjusts future costs from an explicit inflation assumption", () => {
    expect(adjustForInflation(100, 3, 10).adjusted).toBeCloseTo(134.3916, 3);
    expect(adjustForInflation(100, 0, 10).adjusted).toBe(100);
    expect(() => adjustForInflation(1, -100, 2)).toThrow();
  });

  it("round-trips CSV quoting, escaped quotes, commas, and newlines", () => {
    const source = 'name,note\r\nAda,"comma, and ""quote"""\r\nLin,"two\nlines"';
    expect(parseCsv(source)).toEqual([["name", "note"], ["Ada", 'comma, and "quote"'], ["Lin", "two\nlines"]]);
    expect(JSON.parse(csvToJson(source))).toEqual([{ name: "Ada", note: 'comma, and "quote"' }, { name: "Lin", note: "two\nlines" }]);
    expect(parseCsv(jsonToCsv(JSON.stringify([{ name: "Ada", note: 'comma, "quote"' }])))).toEqual([["name", "note"], ["Ada", 'comma, "quote"']]);
  });

  it("rejects malformed and ambiguous tables rather than silently reshaping them", () => {
    expect(() => parseCsv('a,b\n1,"unfinished')).toThrow(/unclosed/);
    expect(() => parseCsv("a,b\n1,2,3")).toThrow(/same/);
    expect(() => csvToJson("name,name\nAda,Lovelace")).toThrow(/unique/);
    expect(() => jsonToCsv('[{"a":1},{"b":2}]')).toThrow(/same/);
  });

  it("retains explicit empty rows without treating blank separators as data", () => {
    expect(JSON.parse(csvToJson('a,b\r\n,\r\n\r\n"x",""\r\n,')))
      .toEqual([{ a: "", b: "" }, { a: "x", b: "" }, { a: "", b: "" }]);
    expect(JSON.parse(csvToJson(jsonToCsv('[{"a":""},{"a":"x"},{"a":null}]'))))
      .toEqual([{ a: "" }, { a: "x" }, { a: "" }]);
    expect(() => csvToJson("a,b\n\n")).toThrow(/at least one data row/);
  });

  it("maps reordered properties to the first record's column order", () => {
    expect(jsonToCsv('[{"name":"Ada","score":95},{"score":88,"name":"Lin"}]'))
      .toBe("name,score\r\nAda,95\r\nLin,88");
    expect(() => jsonToCsv('[{"a":1,"b":2},{"a":3,"c":4}]')).toThrow(/same/);
  });

  it("creates reproducible seeded datasets and optional target correlation", () => {
    expect(generateDataset("seed", 12, "normal")).toEqual(generateDataset("seed", 12, "normal"));
    expect(generateDataset("seed", 12, "uniform")).not.toEqual(generateDataset("other", 12, "uniform"));
    expect(generateDataset("seed", 10, "integer").every(({ y }) => Number.isInteger(y) && y >= 0 && y <= 100)).toBe(true);
    const corrRows = generateDataset("corr-seed", 30, "normal", 0.8);
    const mx = corrRows.reduce((s, p) => s + p.x, 0) / corrRows.length, my = corrRows.reduce((s, p) => s + p.y, 0) / corrRows.length;
    const r = corrRows.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / (Math.hypot(...corrRows.map(p => p.x - mx)) * Math.hypot(...corrRows.map(p => p.y - my)));
    expect(r).toBeCloseTo(0.8, 3);
    expect(() => generateDataset("seed", 10, "normal", 1.5)).toThrow("between -1 and 1");
    expect(() => generateDataset("", 2, "normal")).toThrow();
  });

  it("computes Pearson correlation and reuses the existing graph regression", () => {
    const fit = analyzeLinearData("time,amount\n1,3\n2,5\n3,7");
    expect(fit.correlation).toBeCloseTo(1);
    expect(fit.slope).toBeCloseTo(2);
    expect(fit.intercept).toBeCloseTo(1);
    expect(fit.rSquared).toBeCloseTo(1);
    expect(() => analyzeLinearData("x,y\n1,3\n1,4")).toThrow(/different x/);
    expect(() => analyzeLinearData("x,y\n1,2\n2,2")).toThrow(/identical/);
  });
});

it("rejects misplaced quotes rather than returning corrupted CSV values", () => {
  expect(() => csvToJson('name\nA"da')).toThrow(/Unexpected quote/);
  expect(() => csvToJson('name\n"Ada" ')).toThrow(/Unexpected text/);
  expect(JSON.parse(csvToJson('name\n"Ada "'))).toEqual([{name:"Ada "}]);
});
it("rejects JSON numbers outside the finite representable range, including nested values", () => {
  expect(() => jsonToCsv('[{"value":1e400}]')).toThrow(/numeric range/);
  expect(() => jsonToCsv('[{"value":{"nested":1e400}}]')).toThrow(/numeric range/);
  expect(jsonToCsv('[{"value":1e30}]')).toBe("value\r\n1e+30");
});
