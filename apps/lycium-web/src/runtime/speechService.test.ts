import { describe, expect, it } from "vitest";
import { checkSpeechCompatibility, listSpeechModels, listSpeechVoices } from "./speechService";

describe("browser-local speech model registry", () => {
  it("only lists the implemented Kokoro provider with real voice metadata", () => {
    const models = listSpeechModels();
    expect(models.map(model => model.id)).toEqual([
      "onnx-community/Kokoro-82M-v1.0-ONNX",
      "klein-ml/Klein-TTS-X1.5-Flash",
    ]);
    const voices = listSpeechVoices(models[0].id);
    expect(voices).toHaveLength(28);
    expect(voices.find(voice => voice.id === "af_bella")).toMatchObject({ name: "Bella", language: "en-US", accent: "American English", gender: "female" });
    expect(voices.find(voice => voice.id === "bm_george")).toMatchObject({ name: "George", language: "en-GB", accent: "British English", gender: "male" });
    expect(models[0].capabilities).toMatchObject({ generatedAudio: true, streaming: false, measuredDuration: true, wordTimings: false });
  });

  it("validates only the backend and precision configurations verified for each Kokoro route", () => {
    expect(checkSpeechCompatibility("onnx-community/Kokoro-82M-v1.0-ONNX", "auto", "fp32").compatible).toBe(true);
    expect(checkSpeechCompatibility("onnx-community/Kokoro-82M-v1.0-ONNX", "wasm", "q8").compatible).toBe(true);
    expect(checkSpeechCompatibility("onnx-community/Kokoro-82M-v1.0-ONNX", "wasm", "fp16")).toMatchObject({ compatible: false });
    expect(checkSpeechCompatibility("unimplemented-model", "auto", "fp32")).toMatchObject({ compatible: false });
  });
});
