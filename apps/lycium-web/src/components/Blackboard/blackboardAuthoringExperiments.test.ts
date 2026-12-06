import { describe, expect, it } from "vitest";
import { exportBlackboardSvg } from "./blackboardExport";
import { createBlackboardAuthoringExperiments } from "./blackboardAuthoringExperiments";
import { parseBlackboard } from "./blackboardModel";

describe("representative Blackboard authoring experiments", () => {
  it("produces six valid structured diagrams using native objects and equations", () => {
    const examples = createBlackboardAuthoringExperiments();
    expect(Object.keys(examples)).toHaveLength(6);
    for (const document of Object.values(examples)) {
      expect(parseBlackboard(document).objects.length).toBeGreaterThan(4);
      const svg = exportBlackboardSvg(document);
      expect(svg).toContain("<svg");
      expect(svg).not.toContain("data:image/");
    }
    expect(examples.derivation.objects.some(object => object.type === "equation")).toBe(true);
    expect(examples.graph.objects.some(object => object.type === "arrow")).toBe(true);
  });
});
