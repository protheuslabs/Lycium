import { test, expect } from "vitest";
import { parseIsoTimestamp, parseUnixTimestamp } from "./devTimestampModel";
function invalid(run: () => unknown) { try { run(); return false; } catch { return true; } }
test("converts an explicit ISO time-zone offset across midnight", () => {
  expect(parseIsoTimestamp("1970-01-01T01:30:00+01:30")).toBe(0);
  expect(parseIsoTimestamp("1969-12-31T23:59:59.875-00:01")).toBe(59875);
});
test("rejects calendar rollover and invalid offsets", () => {
  expect(invalid(() => parseIsoTimestamp("2026-02-30T00:00:00+02:00"))).toBe(true);
  expect(invalid(() => parseIsoTimestamp("2026-01-01T00:00:00+24:00"))).toBe(true);
  expect(invalid(() => parseIsoTimestamp("2026-01-01T00:00:00"))).toBe(true);
});
test("rejects non-decimal timestamp syntax", () => {
  expect(invalid(() => parseUnixTimestamp("0x10", "seconds"))).toBe(true);
  expect(invalid(() => parseUnixTimestamp("0b11", "seconds"))).toBe(true);
  expect(parseUnixTimestamp("-1.25", "seconds")).toBe("1969-12-31T23:59:58.750Z");
  expect(parseUnixTimestamp("1e3", "milliseconds")).toBe("1970-01-01T00:00:01.000Z");
});
test("preserves strict UTC timestamps and rejects unsupported ranges", () => {
  expect(parseIsoTimestamp("1969-12-31T23:59:59.875Z")).toBe(-125);
  expect(invalid(() => parseUnixTimestamp("1e99", "seconds"))).toBe(true);
});
