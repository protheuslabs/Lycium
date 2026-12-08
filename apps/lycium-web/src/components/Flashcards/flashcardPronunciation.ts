const MAX_CACHED_PRONUNCIATIONS = 12;
const audioUrls = new Map<string, string>();
const pendingAudio = new Map<string, Promise<string>>();

function remember(key: string, url: string) {
  audioUrls.delete(key);
  audioUrls.set(key, url);
  while (audioUrls.size > MAX_CACHED_PRONUNCIATIONS) {
    const oldest = audioUrls.keys().next().value as string | undefined;
    if (!oldest) break;
    URL.revokeObjectURL(audioUrls.get(oldest)!);
    audioUrls.delete(oldest);
  }
}

/** Generate on demand, share concurrent requests, and keep only a small in-memory audio cache. */
export async function getFlashcardPronunciation(text: string, voiceId: string, speed = 1): Promise<string> {
  const normalized = text.trim();
  if (!normalized) throw new Error("There is no text to pronounce.");
  const key = `${voiceId}\u0000${speed}\u0000${normalized}`;
  const cached = audioUrls.get(key);
  if (cached) {
    audioUrls.delete(key);
    audioUrls.set(key, cached);
    return cached;
  }
  const existing = pendingAudio.get(key);
  if (existing) return existing;
  const task = import("../../runtime/speechService").then(({ generateSpeech }) =>
    generateSpeech(normalized, { voiceId, speed, backend: "auto", precision: "fp32", useCache: true }),
  ).then(({ audio }) => {
    const url = URL.createObjectURL(audio);
    remember(key, url);
    return url;
  }).finally(() => pendingAudio.delete(key));
  pendingAudio.set(key, task);
  return task;
}
