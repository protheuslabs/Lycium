import { describe, expect, it } from "vitest";
import { checklistCsv, findMeetingActions, usageByDay } from "./dec31LifeModel";
import { captureRemoval, restoreRemovals } from "./localListUndo";

describe("Dec 31 life workflows", () => {
  it("preserves quoted multiline Unicode and guards formula cells", () => {
    expect(checklistCsv([["Item", "Status"], ['=HYPERLINK("x")', "🌻\nDone"]])).toBe('"Item","Status"\r\n"\'=HYPERLINK(""x"")","🌻\nDone"');
  });
  it("combines owner/task terms and completion without mutating action order", () => {
    const actions = [{ id: "1", task: "Send recap", owner: "Alex", due: "", done: false }, { id: "2", task: "Send recap", owner: "Sam", due: "", done: true }];
    expect(findMeetingActions(actions, "open", "Alex recap").map(a=>a.id)).toEqual(["1"]);
    expect(findMeetingActions(actions, "done", "recap").map(a=>a.id)).toEqual(["2"]);
    expect(findMeetingActions(actions, "all", "unknown")).toEqual([]);
    expect(actions.map(a=>a.id)).toEqual(["1","2"]);
  });
  it("recalculates recent days in descending date order without fabricating absent days", () => {
    expect(usageByDay([{date:"2026-12-28",minutes:60},{date:"2026-12-30",minutes:4},{date:"2026-12-28",minutes:10}])).toEqual([{date:"2026-12-30",minutes:4},{date:"2026-12-28",minutes:70}]);
  });
  it("recovers adjacent and nonadjacent removals in original sequence with new rows intact", () => {
    const rows = ["a","b","c","d","e"].map(id=>({id,done:id==="c"}));
    const removals = [rows[0]!,rows[1]!,rows[3]!].map(row=>captureRemoval(rows,row));
    const later = {id:"f",done:false};
    expect(restoreRemovals([rows[2]!,rows[4]!,later],removals)).toEqual([...rows,later]);
  });
});
