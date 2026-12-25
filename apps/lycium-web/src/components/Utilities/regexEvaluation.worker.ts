import { evaluateRegex, replaceRegex, type RegexFlag } from "./regexUtilityModel";

self.onmessage = (event: MessageEvent<{ pattern: string; flags: RegexFlag[]; text: string; replacement?: string }>) => {
  const { pattern, flags, text, replacement } = event.data;
  const analysis = evaluateRegex(pattern, flags, text);
  const replaced = replacement === undefined ? undefined : replaceRegex(pattern, flags, text, replacement);
  self.postMessage({ analysis, replaced });
};
