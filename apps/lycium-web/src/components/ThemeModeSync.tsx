"use client";

import { useLayoutEffect } from "react";
import { applyDocumentTheme, readDocumentThemeMode } from "../runtime/documentTheme";

export default function ThemeModeSync() {
  useLayoutEffect(() => {
    const applyStoredTheme = () => applyDocumentTheme(readDocumentThemeMode());
    applyStoredTheme();

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onMediaChange = () => {
      if (readDocumentThemeMode() === "auto") applyStoredTheme();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === "lycium-theme-mode") applyStoredTheme();
    };
    const observer = new MutationObserver(() => {
      const root = document.documentElement;
      if (!root.hasAttribute("data-theme") || !root.hasAttribute("data-theme-mode")) applyStoredTheme();
    });

    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-theme-mode"] });
    media.addEventListener("change", onMediaChange);
    window.addEventListener("storage", onStorage);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", onMediaChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return null;
}
