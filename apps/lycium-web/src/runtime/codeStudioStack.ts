export interface StudioStackFrame { label: string; fileName: string; line: number; column: number }

/** Map only locations belonging to the generated preview bundle, never arbitrary URLs. */
export function studioStackFrames(text: string, map: (line: number, column: number) => { fileName: string; line: number; column: number } | null): StudioStackFrame[] {
  return text.split("\n").slice(1, 51).flatMap(label => {
    const match = label.match(/(?:lycium-sandbox\/[^\s():]+|__lycium_bundle\.js|about:srcdoc):(\d+):(\d+)/);
    if (!match) return [];
    const location = map(Number(match[1]), Number(match[2]));
    return location ? [{ label: label.trim().slice(0, 300), ...location }] : [];
  });
}
