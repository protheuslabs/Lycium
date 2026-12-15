import type { SpeechPrecision } from "../../runtime/speechService";

export const SPEECH_PREVIEW_TEXT = "A clear voice can make a long passage easier to follow. This is a short sample of the selected speaker.";
export const SPEECH_PRECISIONS: SpeechPrecision[] = ["fp32", "fp16", "q8", "q4", "q4f16"];
export type SpeechPlaybackState = "idle" | "playing" | "paused" | "speed-reading" | "speed-paused";
