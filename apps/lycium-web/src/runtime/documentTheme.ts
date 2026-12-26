export type DocumentThemeMode = "light" | "dark" | "auto";

export function readDocumentThemeMode(): DocumentThemeMode {
  try {
    const stored = window.localStorage.getItem("lycium-theme-mode");
    return stored === "light" || stored === "dark" || stored === "auto" ? stored : "auto";
  } catch {
    return "auto";
  }
}

export function resolveDocumentTheme(mode: DocumentThemeMode): "light" | "dark" {
  if (mode === "light" || mode === "dark") return mode;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyDocumentTheme(mode: DocumentThemeMode = readDocumentThemeMode()) {
  const resolved = resolveDocumentTheme(mode);
  const root = document.documentElement;
  root.setAttribute("data-theme", resolved);
  root.setAttribute("data-theme-mode", mode);
  root.style.colorScheme = resolved;
  return resolved;
}
