import { evaluateRegex, type RegexFlag } from "./regexUtilityModel";

self.onmessage = (event: MessageEvent<{ pattern: string; flags: RegexFlag[]; text: string }>) => {
  const { pattern, flags, text } = event.data;
  self.postMessage(evaluateRegex(pattern, flags, text));
};
