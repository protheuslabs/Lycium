import { describe, expect, it } from "vitest";
import { actionMarkdown, agendaSchedule } from "./meetingPlannerModel";

describe("meeting planner", () => {
  it("recalculates cumulative clock intervals and identifies midnight rollover", () => {
    expect(agendaSchedule("23:50", [10, 25])).toEqual(["23:50 – 00:00 (+1d)", "00:00 (+1d) – 00:25 (+1d)"]);
    expect(agendaSchedule("23:50", [25, 10])).toEqual(["23:50 – 00:15 (+1d)", "00:15 (+1d) – 00:25 (+1d)"]);
    expect(agendaSchedule("", [10])).toEqual([]);
  });
  it("exports follow-up state and accountability", () => {
    expect(actionMarkdown([{ id: "1", task: "Review", owner: "Taylor", due: "2026-12-28", done: true }, {id:"2", task:"Draft", owner:"", due:"", done:false}])).toBe("- [x] Review — Owner: Taylor · Due: 2026-12-28\n- [ ] Draft");
  });
});
