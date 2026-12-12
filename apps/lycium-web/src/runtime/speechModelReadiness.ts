/** Only routes with a verified tokenizer and real audio output may synthesize. */
const VERIFIED_MODEL_IDS = new Set(["onnx-community/Kokoro-82M-v1.0-ONNX"]);

export function isVerifiedStudioSpeechModel(modelId: string): boolean {
  return VERIFIED_MODEL_IDS.has(modelId);
}

export function speechModelReadinessMessage(modelId: string): string {
  if (isVerifiedStudioSpeechModel(modelId)) return "";
  return `${modelId} is temporarily unavailable: its model tokenizer and audio output are not verified. Select Kokoro 82M to continue.`;
}
