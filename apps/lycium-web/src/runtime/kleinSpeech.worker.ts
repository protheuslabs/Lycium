type KleinWorkerRequest =
  | { type: "load"; id: number }
  | { type: "generate"; id: number; text: string; voice: string; speed?: number }
  | { type: "cancel"; id: number };

type KleinWorkerReply = { type: "error"; id?: number; message: string; fatal?: boolean };

const workerScope = self as unknown as {
  postMessage(message: KleinWorkerReply): void;
  addEventListener(type: string, listener: (event: MessageEvent<KleinWorkerRequest>) => void): void;
};

/**
 * Fail closed until the official IPA frontend and complete ONNX synthesis
 * contract are implemented and verified. Never return substitute/silent audio.
 */
workerScope.addEventListener("message", event => {
  const request = event.data;
  if (request.type === "cancel") return;
  workerScope.postMessage({
    type: "error",
    id: request.id,
    fatal: true,
    message: "Klein TTS is disabled: its verified IPA frontend and complete synthesis contract are not implemented in Lycium yet.",
  });
});
