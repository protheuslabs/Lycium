export type QuickToolsDisplayMode = "pinned" | "recent" | "frequent" | "hybrid";
export type QuickToolsPreferences = {
  version: 1;
  displayMode: QuickToolsDisplayMode;
  pinnedIds: string[];
  recentIds: string[];
  usageCounts: Record<string, number>;
};

export const QUICK_TOOLS_STORAGE_KEY = "lycium-quick-tools-preferences-v1";
export const DEFAULT_QUICK_TOOLS_PREFERENCES: QuickToolsPreferences = { version: 1, displayMode: "hybrid", pinnedIds: [], recentIds: [], usageCounts: {} };

export function normalizeQuickToolsPreferences(value: unknown, validIds: readonly string[]): QuickToolsPreferences {
  if (!value || typeof value !== "object") return structuredClone(DEFAULT_QUICK_TOOLS_PREFERENCES);
  const record = value as Partial<QuickToolsPreferences>;
  const valid = new Set(validIds);
  const ids = (items: unknown) => Array.isArray(items) ? [...new Set(items.filter((item): item is string => typeof item === "string" && valid.has(item)))] : [];
  const counts = record.usageCounts && typeof record.usageCounts === "object" ? record.usageCounts : {};
  return {
    version: 1,
    displayMode: ["pinned", "recent", "frequent", "hybrid"].includes(String(record.displayMode)) ? record.displayMode! : "hybrid",
    pinnedIds: ids(record.pinnedIds),
    recentIds: ids(record.recentIds).slice(0, 8),
    usageCounts: Object.fromEntries(Object.entries(counts).filter(([id, count]) => valid.has(id) && typeof count === "number" && Number.isFinite(count) && count > 0).map(([id, count]) => [id, Math.floor(count as number)])),
  };
}

export function readQuickToolsPreferences(validIds: readonly string[]): QuickToolsPreferences {
  try {
    const raw = window.localStorage.getItem(QUICK_TOOLS_STORAGE_KEY);
    return normalizeQuickToolsPreferences(raw ? JSON.parse(raw) : null, validIds);
  } catch { return structuredClone(DEFAULT_QUICK_TOOLS_PREFERENCES); }
}

export function writeQuickToolsPreferences(value: QuickToolsPreferences, validIds: readonly string[]): QuickToolsPreferences {
  const normalized = normalizeQuickToolsPreferences(value, validIds);
  try {
    window.localStorage.setItem(QUICK_TOOLS_STORAGE_KEY, JSON.stringify(normalized));
    window.dispatchEvent(new Event("lycium:quicktoolschange"));
  } catch { /* Local preferences are optional. */ }
  return normalized;
}

export function recordQuickToolUse(preferences: QuickToolsPreferences, id: string, validIds: readonly string[]): QuickToolsPreferences {
  const recentIds = [id, ...preferences.recentIds.filter(item => item !== id)].slice(0, 8);
  return normalizeQuickToolsPreferences({ ...preferences, recentIds, usageCounts: { ...preferences.usageCounts, [id]: (preferences.usageCounts[id] ?? 0) + 1 } }, validIds);
}

export function movePinnedQuickTool(preferences: QuickToolsPreferences, id: string, direction: -1 | 1, validIds: readonly string[]): QuickToolsPreferences {
  const pinnedIds = [...preferences.pinnedIds];
  const index = pinnedIds.indexOf(id);
  const nextIndex = index + direction;
  if (index < 0 || nextIndex < 0 || nextIndex >= pinnedIds.length) return normalizeQuickToolsPreferences(preferences, validIds);
  [pinnedIds[index], pinnedIds[nextIndex]] = [pinnedIds[nextIndex]!, pinnedIds[index]!];
  return normalizeQuickToolsPreferences({ ...preferences, pinnedIds }, validIds);
}

export function orderQuickTools(ids: readonly string[], preferences: QuickToolsPreferences, contextualIds: readonly string[] = []): string[] {
  const available = new Set(ids);
  const unique = (values: readonly string[]) => [...new Set(values.filter(id => available.has(id)))];
  const pinned = unique(preferences.pinnedIds);
  const recent = unique(preferences.recentIds);
  const contextual = unique(contextualIds);
  const frequent = unique(Object.keys(preferences.usageCounts).sort((a,b) => (preferences.usageCounts[b] ?? 0) - (preferences.usageCounts[a] ?? 0)));
  const ordered = preferences.displayMode === "pinned" ? pinned
    : preferences.displayMode === "recent" ? recent
      : preferences.displayMode === "frequent" ? frequent
        : [...pinned, ...contextual, ...recent];
  return [...new Set(ordered)];
}
