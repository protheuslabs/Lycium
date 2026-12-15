import { describe, expect, it } from "vitest";
import { INTELLIGENCE_MODEL_REGISTRY, listIntelligenceModels } from "./intelligenceModelRegistry";

describe("intelligence model evaluation registry", () => {
  it("records immutable identity, license, runtime, and measured artifact details", () => {
    const ids = INTELLIGENCE_MODEL_REGISTRY.map((model) => model.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const model of INTELLIGENCE_MODEL_REGISTRY) {
      expect(model.upstreamRepository).toBeTruthy();
      expect(model.revision).toBeTruthy();
      expect(model.license).toBeTruthy();
      expect(model.parameterCount).toBeGreaterThan(0);
      expect(model.artifactFormat).toBeTruthy();
      expect(model.capabilities).toContain("inline-code-completion");
      expect(model.inferenceBackends.length).toBeGreaterThan(0);
      expect(model.evidenceUrl).toMatch(/^https:\/\//);
    }
  });

  it("does not advertise an unapproved candidate as a production-ready model", () => {
    expect(listIntelligenceModels("inline-code-completion")).toHaveLength(5);
    expect(INTELLIGENCE_MODEL_REGISTRY.every((model) => model.status !== "candidate")).toBe(true);
    expect(INTELLIGENCE_MODEL_REGISTRY.find((model) => model.id === "qwen2.5-coder-0.5b-onnx")?.status).toBe("blocked");
  });
});
