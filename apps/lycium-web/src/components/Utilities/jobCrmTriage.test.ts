import { describe, expect, it } from "vitest";
import { compareJobCrmTriage } from "./jobCrmTriage";

describe("Job CRM application triage", () => {
  it("uses priority rank rather than alphabetical labels", () => {
    const applications = [{ priority: "high" }, { priority: "low" }, { priority: "urgent" }, { priority: "normal" }] as const;
    expect([...applications].sort((a, b) => compareJobCrmTriage(a, b, "priority", "desc")).map(({ priority }) => priority))
      .toEqual(["urgent", "high", "normal", "low"]);
    expect([...applications].sort((a, b) => compareJobCrmTriage(a, b, "priority", "asc")).map(({ priority }) => priority))
      .toEqual(["low", "normal", "high", "urgent"]);
  });

  it("compares actual times and keeps unscheduled records at the end", () => {
    const earlier = { priority: "high", followUpAt: "2026-12-21T10:00:00+02:00" } as const;
    const later = { priority: "normal", followUpAt: "2026-12-21T09:00:00Z" } as const;
    const undated = { priority: "low" } as const;
    const invalid = { priority: "urgent", followUpAt: "not a date" } as const;
    const apps = [undated, invalid, later, earlier];
    expect([...apps].sort((a, b) => compareJobCrmTriage(a, b, "followUpAt", "asc"))).toEqual([earlier, later, undated, invalid]);
    expect([...apps].sort((a, b) => compareJobCrmTriage(a, b, "followUpAt", "desc"))).toEqual([later, earlier, undated, invalid]);
  });
});
