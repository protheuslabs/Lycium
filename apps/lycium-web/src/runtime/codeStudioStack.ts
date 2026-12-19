export interface StudioStackFrame { label: string; fileName: string; line: number; column: number }

/** Map only locations belonging to the generated preview bundle, never arbitrary URLs. */
export function studioStackFrames(text: string, map: (line: number, column: number) => { fileName: string; line: number; column: number } | null, bundleLabel = "__lycium_bundle.js"): StudioStackFrame[] {
  return text.split("\n").slice(1, 51).flatMap(label => {
    const match = label.match(/(?:^|[\s(@])([^\s()]+):(\d+):(\d+)\)?\s*$/);
    if (!match || match[1] !== bundleLabel) return [];
    const location = map(Number(match[2]), Number(match[3]));
    return location ? [{ label: label.trim().slice(0, 300), ...location }] : [];
  });
}
