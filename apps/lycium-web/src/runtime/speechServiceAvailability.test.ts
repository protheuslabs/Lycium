import { describe, expect, it } from "vitest";
import { DEFAULT_SPEECH_MODEL_ID, SPEECH_MODELS, checkSpeechCompatibility } from "./speechService";

describe("shared speech model availability", () => {
  it("defaults the shared service to verified Kokoro instead of disabled Klein", () => {
    const model = SPEECH_MODELS.find(candidate => candidate.id === DEFAULT_SPEECH_MODEL_ID);
    expect(model?.provider).toBe("kokoro-js");
    expect(model?.available).toBe(true);
  });

  it("keeps Klein visible as unavailable and rejects it before worker inference", () => {
    const klein = SPEECH_MODELS.find(candidate => candidate.provider === "klein-onnx");
    expect(klein?.available).toBe(false);
    expect(checkSpeechCompatibility(klein!.id, "auto", "fp32")).toMatchObject({ compatible: false });
  });
});
