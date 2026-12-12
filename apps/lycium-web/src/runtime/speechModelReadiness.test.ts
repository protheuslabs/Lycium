import { describe, expect, it } from "vitest";
import { isVerifiedStudioSpeechModel, speechModelReadinessMessage } from "./speechModelReadiness";

describe("Speech Studio model readiness", () => {
  it("allows only the verified Kokoro model to synthesize audio", () => {
    expect(isVerifiedStudioSpeechModel("onnx-community/Kokoro-82M-v1.0-ONNX")).toBe(true);
    expect(isVerifiedStudioSpeechModel("klein-ml/Klein-TTS-X1.5-Flash")).toBe(false);
  });

  it("explains why unverified models cannot synthesize", () => {
    expect(speechModelReadinessMessage("klein-ml/Klein-TTS-X1.5-Flash")).toContain("tokenizer and audio output are not verified");
  });
});
