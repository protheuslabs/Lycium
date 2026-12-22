import { describe, expect, it } from "vitest";
import { isWorkbenchLayoutCompatible, makeWorkbenchPanelId, validateWorkbenchPreset } from "./workbenchModel";
import { CODE_STUDIO_PANEL_DEFINITIONS, CODE_STUDIO_WORKBENCH_PRESETS } from "../components/Utilities/codeStudioWorkbenchConfig";

describe("shared workbench contracts", () => {
  const supported = new Set(["editor", "preview", "explorer"]);

  it("validates a panel registry and preset references", () => {
    expect(validateWorkbenchPreset({ id: "test", label: "Test", placements: [
      { id: "editor-a", type: "editor", title: "Editor" },
      { id: "preview", type: "preview", title: "Preview", direction: "below", referencePanelId: "editor-a" },
    ] }, supported)).toEqual([]);
    expect(validateWorkbenchPreset({ id: "bad", label: "Bad", placements: [
      { id: "one", type: "missing", title: "Missing" },
      { id: "two", type: "editor", title: "Editor", direction: "right", referencePanelId: "later" },
    ] }, supported)).toEqual(["Unsupported panel type: missing", "Panel two references a panel that must be placed earlier: later"]);
  });

  it("restores serialized layouts only when every panel type is available", () => {
    const layout = { panels: { a: { component: "lycium-workbench-panel", params: { type: "editor" } } }, grid: { root: { type: "leaf", data: { views: ["a"] } } } };
    expect(isWorkbenchLayoutCompatible(layout, supported)).toBe(true);
    const dockviewLayout = { panels: { a: { contentComponent: "lycium-workbench-panel", params: { type: "preview" } } }, grid: { root: { type: "leaf", data: { views: ["a"] } } } };
    expect(isWorkbenchLayoutCompatible(dockviewLayout, supported)).toBe(true);
    expect(isWorkbenchLayoutCompatible(layout, new Set(["preview"]))).toBe(false);
    expect(isWorkbenchLayoutCompatible({ panels: {} }, supported)).toBe(false);
    expect(isWorkbenchLayoutCompatible(null, supported)).toBe(false);
  });

  it("defines unique registered panels and includes the implemented Local Git panel", () => {
    expect(CODE_STUDIO_WORKBENCH_PRESETS).toHaveLength(5);
    const panelTypes = new Set(CODE_STUDIO_PANEL_DEFINITIONS.map((panel) => panel.id));
    expect(panelTypes.size).toBe(CODE_STUDIO_PANEL_DEFINITIONS.length);
    expect(new Set(CODE_STUDIO_WORKBENCH_PRESETS.map((preset) => preset.id)).size).toBe(CODE_STUDIO_WORKBENCH_PRESETS.length);
    for (const preset of CODE_STUDIO_WORKBENCH_PRESETS) {
      expect(validateWorkbenchPreset(preset, panelTypes)).toEqual([]);
    }
    expect(CODE_STUDIO_PANEL_DEFINITIONS.filter((panel) => panel.id === "git")).toMatchObject([{ id: "git", title: "Local Git" }]);
    const gitLayout = { panels: { a: { component: "lycium-workbench-panel", params: { type: "git" } } }, grid: { root: { type: "leaf", data: { views: ["a"] } } } };
    expect(isWorkbenchLayoutCompatible(gitLayout, panelTypes)).toBe(true);
    expect(isWorkbenchLayoutCompatible(gitLayout, supported)).toBe(false);
    expect(makeWorkbenchPanelId("editor", 3)).toBe("editor-3");
  });
});
