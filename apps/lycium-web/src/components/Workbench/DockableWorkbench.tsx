"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DockviewReact, type DockviewApi, type IDockviewHeaderActionsProps, type IDockviewPanelProps } from "dockview-react";
import { PanelLeft, PanelLeftClose, Plus, RotateCcw, Save, Search, X } from "lucide-react";
import "dockview-react/dist/styles/dockview.css";
import "./dockableWorkbench.css";
import { isWorkbenchLayoutCompatible, makeWorkbenchPanelId, validateWorkbenchPreset, type WorkbenchPanelDefinition, type WorkbenchPanelParams, type WorkbenchPanelPlacement, type WorkbenchPreset } from "../../runtime/workbenchModel";

interface WorkbenchPanelContentProps { type: string; instanceId: string; visible: boolean; onClose: () => void }
export interface WorkbenchActivityItem { type: string; label: string; icon: React.ReactNode }
interface SavedWorkbenchLayout { id: string; label: string; layout: ReturnType<DockviewApi["toJSON"]> }
interface WorkbenchContextValue { renderPanel: (panel: WorkbenchPanelContentProps) => React.ReactNode; addPanelToGroup: (groupId: string) => void }

const WorkbenchContext = createContext<WorkbenchContextValue | null>(null);
const CUSTOM_LAYOUT = "custom";

function readSavedLayouts(storageKey: string): SavedWorkbenchLayout[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey) ?? "[]") as unknown;
    return Array.isArray(parsed) ? parsed.filter((item): item is SavedWorkbenchLayout => Boolean(item && typeof item === "object" && typeof (item as SavedWorkbenchLayout).id === "string" && typeof (item as SavedWorkbenchLayout).label === "string" && (item as SavedWorkbenchLayout).layout)) : [];
  } catch { return []; }
}

function PanelContent({ params, api }: IDockviewPanelProps<WorkbenchPanelParams>) {
  const context = useContext(WorkbenchContext);
  const [visible, setVisible] = useState(api.isVisible);
  useEffect(() => {
    setVisible(api.isVisible);
    const subscription = api.onDidVisibilityChange((event) => setVisible(event.isVisible));
    return () => subscription.dispose();
  }, [api]);
  if (!context) return null;
  return <>{context.renderPanel({ type: params.type, instanceId: params.instanceId, visible, onClose: () => api.close() })}</>;
}

function GroupPanelActions({ group }: IDockviewHeaderActionsProps) {
  const context = useContext(WorkbenchContext);
  const collapsed = group.api.isCollapsed();
  return <div className="ly-workbench-group-actions">
    <button type="button" className="ly-workbench-group-tool" aria-label={collapsed ? `Expand group ${group.id}` : `Collapse edge group ${group.id}`} title={collapsed ? "Expand group" : "Collapse edge group"} onClick={() => collapsed ? group.api.expand() : group.api.collapse()}><PanelLeftClose size={13} /></button>
    <button type="button" className="ly-workbench-group-tool" aria-label={`Add panel to group ${group.id}`} title="Add panel to this group" onClick={() => context?.addPanelToGroup(group.id)}><Plus size={14} /></button>
  </div>;
}

export interface DockableWorkbenchProps {
  id: string;
  layoutStorageKey: string;
  definitions: WorkbenchPanelDefinition[];
  presets: WorkbenchPreset[];
  defaultPresetId: string;
  popoutUrl?: string;
  className?: string;
  activityItems?: WorkbenchActivityItem[];
  renderPanel: (panel: WorkbenchPanelContentProps) => React.ReactNode;
  onLayoutRestored?: () => void;
  onActivePanelChange?: (panelId: string | null, type: string | null) => void;
}

export function DockableWorkbench({ id, layoutStorageKey, definitions, presets, defaultPresetId, popoutUrl, className, activityItems = [], renderPanel, onLayoutRestored, onActivePanelChange }: DockableWorkbenchProps) {
  const apiRef = useRef<DockviewApi | null>(null);
  const [dockviewApi, setDockviewApi] = useState<DockviewApi | null>(null);
  const panelSequence = useRef(0);
  const catalogTargetGroup = useRef<string | null>(null);
  const applyingLayout = useRef(false);
  const presetIdRef = useRef(defaultPresetId);
  const customLayoutsKey = `${layoutStorageKey}:saved-layouts`;
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogQuery, setCatalogQuery] = useState("");
  const [presetId, setPresetIdState] = useState(defaultPresetId);
  const [activeType, setActiveType] = useState("");
  const [layoutMessage, setLayoutMessage] = useState("");
  const [savedLayouts, setSavedLayouts] = useState<SavedWorkbenchLayout[]>(() => readSavedLayouts(customLayoutsKey));
  const setPresetId = (value: string) => { presetIdRef.current = value; setPresetIdState(value); };
  const supportedTypes = useMemo(() => new Set(definitions.map((definition) => definition.id)), [definitions]);
  const presetById = useMemo(() => new Map(presets.map((preset) => [preset.id, preset])), [presets]);

  const contextValue = useMemo<WorkbenchContextValue>(() => ({
    renderPanel,
    addPanelToGroup: (groupId) => { catalogTargetGroup.current = groupId; setCatalogQuery(""); setCatalogOpen(true); },
  }), [renderPanel]);

  const setPanel = useCallback((placement: WorkbenchPanelPlacement, referenceGroup?: string) => {
    const api = apiRef.current;
    if (!api || !supportedTypes.has(placement.type)) return;
    const position = referenceGroup
      ? { referenceGroup, direction: "within" as const }
      : placement.referencePanelId
        ? { referencePanel: placement.referencePanelId, direction: placement.direction ?? "right" }
        : undefined;
    const panelId = placement.id || makeWorkbenchPanelId(placement.type, ++panelSequence.current);
    const numericSuffix = Number(panelId.split("-").at(-1));
    if (Number.isFinite(numericSuffix)) panelSequence.current = Math.max(panelSequence.current, numericSuffix);
    api.addPanel({ id: panelId, component: "lycium-workbench-panel", title: placement.title, params: { type: placement.type, instanceId: panelId } satisfies WorkbenchPanelParams, renderer: "always", ...(position ? { position } : {}) });
  }, [supportedTypes]);

  const openDefinition = useCallback((definition: WorkbenchPanelDefinition) => {
    const api = apiRef.current;
    if (!api) return;
    if (!definition.multiple) {
      const existing = api.panels.find((panel) => (panel.params as WorkbenchPanelParams).type === definition.id);
      if (existing) { existing.api.setActive(); setCatalogOpen(false); return; }
    }
    const panelId = makeWorkbenchPanelId(definition.id, ++panelSequence.current);
    setPanel({ id: panelId, type: definition.id, title: definition.title }, catalogTargetGroup.current ?? undefined);
    catalogTargetGroup.current = null;
    setCatalogOpen(false);
  }, [setPanel]);

  const focusDefinition = useCallback((definition: WorkbenchPanelDefinition) => {
    const api = apiRef.current;
    if (!api) return;
    const existing = api.panels.find((panel) => (panel.params as WorkbenchPanelParams).type === definition.id);
    if (existing) {
      existing.api.setActive();
      setCatalogOpen(false);
      catalogTargetGroup.current = null;
      return;
    }
    openDefinition(definition);
  }, [openDefinition]);

  const applyPreset = useCallback((nextPresetId: string) => {
    const api = apiRef.current;
    const preset = presetById.get(nextPresetId);
    if (!api || !preset) return;
    const errors = validateWorkbenchPreset(preset, supportedTypes);
    if (errors.length) { setLayoutMessage(errors.join(" ")); return; }
    const previousPreset = presetById.get(presetIdRef.current);
    applyingLayout.current = true;
    const dockingPosition = (direction: WorkbenchPanelPlacement["direction"]) => direction === "above" ? "top" : direction === "below" ? "bottom" : direction === "within" ? "center" : direction ?? "right";
    for (const placement of preset.placements) {
      const existing = api.panels.find((panel) => panel.id === placement.id);
      if (!existing) {
        setPanel(placement);
        continue;
      }
      if (existing.title !== placement.title) existing.api.setTitle(placement.title);
      if (!placement.referencePanelId) continue;
      const previousPlacement = previousPreset?.placements.find((candidate) => candidate.id === placement.id);
      if (previousPlacement?.referencePanelId === placement.referencePanelId && previousPlacement.direction === placement.direction) continue;
      const reference = api.panels.find((panel) => panel.id === placement.referencePanelId);
      if (!reference) continue;
      const position = dockingPosition(placement.direction);
      if (existing.group.id === reference.group.id && position === "center") continue;
      existing.api.moveTo({ group: reference.group, position, skipSetActive: true });
    }
    const visiblePanelIds = new Set(preset.placements.map((placement) => placement.id));
    api.panels.filter((panel) => !visiblePanelIds.has(panel.id)).forEach((panel) => panel.api.close());
    api.panels.find((panel) => panel.id === preset.placements[0]?.id)?.api.setActive();
    setPresetId(preset.id);
    setLayoutMessage(`${preset.label} layout loaded`);
    window.setTimeout(() => { applyingLayout.current = false; }, 0);
  }, [presetById, setPanel, setPresetId, supportedTypes]);

  const restoreSavedLayout = useCallback((savedId: string) => {
    const saved = savedLayouts.find((layout) => layout.id === savedId);
    const api = apiRef.current;
    if (!saved || !api) return;
    if (!isWorkbenchLayoutCompatible(saved.layout, supportedTypes)) {
      setLayoutMessage(`“${saved.label}” uses a panel that is no longer available.`);
      return;
    }
    applyingLayout.current = true;
    try {
      api.fromJSON(saved.layout);
      setPresetId(saved.id);
      setLayoutMessage(`${saved.label} layout loaded`);
    } catch {
      setLayoutMessage(`“${saved.label}” could not be restored. Choose another layout.`);
    } finally {
      window.setTimeout(() => { applyingLayout.current = false; }, 0);
    }
  }, [savedLayouts, setPresetId, supportedTypes]);

  const saveCurrentLayout = useCallback((api: DockviewApi) => {
    try { localStorage.setItem(layoutStorageKey, JSON.stringify({ version: 1, layout: api.toJSON(), selectedLayoutId: presetIdRef.current })); }
    catch { setLayoutMessage("Workspace layout could not be saved in this browser."); }
  }, [layoutStorageKey]);

  const handleReady = useCallback(({ api }: { api: DockviewApi }) => {
    apiRef.current = api;
    setDockviewApi(api);
    let restored = false;
    try {
      const stored = JSON.parse(localStorage.getItem(layoutStorageKey) ?? "null") as { version?: number; layout?: unknown; selectedLayoutId?: string } | null;
      if (stored?.version === 1 && stored.layout) {
        if (isWorkbenchLayoutCompatible(stored.layout, supportedTypes)) {
          api.fromJSON(stored.layout as ReturnType<DockviewApi["toJSON"]>);
          const selected = stored.selectedLayoutId;
          setPresetId(selected && (presetById.has(selected) || savedLayouts.some((layout) => layout.id === selected)) ? selected : CUSTOM_LAYOUT);
          setLayoutMessage("Workspace restored");
          restored = true;
        } else {
          setLayoutMessage("Saved workspace used unavailable panels; the default layout was loaded.");
        }
      }
    } catch { localStorage.removeItem(layoutStorageKey); }
    if (!restored) applyPreset(defaultPresetId);
    onLayoutRestored?.();
  }, [applyPreset, defaultPresetId, layoutStorageKey, onLayoutRestored, presetById, savedLayouts, setPresetId, supportedTypes]);

  useEffect(() => {
    if (!dockviewApi) return;
    const layoutSubscription = dockviewApi.onDidLayoutChange(() => {
      if (!applyingLayout.current) setPresetId(CUSTOM_LAYOUT);
      saveCurrentLayout(dockviewApi);
    });
    const activeSubscription = dockviewApi.onDidActivePanelChange((event) => {
      const params = event.panel?.params as WorkbenchPanelParams | undefined;
      setActiveType(params?.type ?? "");
      onActivePanelChange?.(event.panel?.id ?? null, params?.type ?? null);
    });
    saveCurrentLayout(dockviewApi);
    return () => {
      layoutSubscription.dispose();
      activeSubscription.dispose();
    };
  }, [dockviewApi, onActivePanelChange, saveCurrentLayout]);

  useEffect(() => {
    try { localStorage.setItem(customLayoutsKey, JSON.stringify(savedLayouts)); }
    catch { setLayoutMessage("Saved layouts could not be written to browser storage."); }
  }, [customLayoutsKey, savedLayouts]);

  useEffect(() => {
    const onOpenPanel = (event: Event) => {
      const type = (event as CustomEvent<unknown>).detail;
      if (typeof type !== "string") return;
      const definition = definitions.find((candidate) => candidate.id === type);
      // On small screens, open requested panels as tabs in the active group
      // so split panes remain usable and their controls cannot overlap sashes.
      if (definition && window.matchMedia("(max-width: 760px)").matches) {
        const active = apiRef.current?.activePanel;
        if (active) {
          catalogTargetGroup.current = active.group.id;
          const existing = apiRef.current?.panels.find(panel => (panel.params as WorkbenchPanelParams).type === definition.id);
          if (existing && existing.group.id !== active.group.id) existing.api.moveTo({ group: active.group, position: "center" });
        }
      }
      if (definition) openDefinition(definition);
    };
    window.addEventListener("lycium-workbench-open-panel", onOpenPanel);
    return () => window.removeEventListener("lycium-workbench-open-panel", onOpenPanel);
  }, [definitions, openDefinition]);

  const saveNamedLayout = () => {
    const api = apiRef.current;
    if (!api) return;
    const label = window.prompt("Name this workspace layout")?.trim();
    if (!label) return;
    const id = `saved-${crypto.randomUUID()}`;
    const layout = api.toJSON();
    const next = [...savedLayouts.filter((item) => item.label.toLowerCase() !== label.toLowerCase()), { id, label, layout }];
    setSavedLayouts(next);
    setPresetId(id);
    setLayoutMessage(`Saved “${label}” layout`);
  };

  const filteredDefinitions = definitions.filter((definition) => {
    const query = catalogQuery.trim().toLowerCase();
    return !query || `${definition.title} ${definition.description} ${definition.keywords.join(" ")}`.toLowerCase().includes(query);
  });
  const selectedSaved = savedLayouts.find((layout) => layout.id === presetId);

  return <WorkbenchContext.Provider value={contextValue}>
    <section className={`ly-workbench ${className ?? ""}`} aria-label={`${id} workspace`}>
      <header className="ly-workbench-toolbar">
        <div className="ly-workbench-toolbar-start">
          <span className="ly-workbench-brand"><PanelLeft size={15} /> Workbench</span>
          <label className="ly-workbench-layout-label">Layout
            <select aria-label="Workspace layout" value={presetId} onChange={(event) => presetById.has(event.target.value) ? applyPreset(event.target.value) : restoreSavedLayout(event.target.value)}>
              {presets.map((preset) => <option key={preset.id} value={preset.id}>{preset.label}</option>)}
              {savedLayouts.map((layout) => <option key={layout.id} value={layout.id}>{layout.label}</option>)}
              {!presetById.has(presetId) && !selectedSaved && <option value={CUSTOM_LAYOUT}>Custom layout</option>}
            </select>
          </label>
          <button type="button" className="ly-workbench-toolbar-button" onClick={() => applyPreset(defaultPresetId)} title="Reset workspace layout"><RotateCcw size={14} /><span>Reset</span></button>
          <button type="button" className="ly-workbench-toolbar-button" onClick={saveNamedLayout} title="Save current workspace layout"><Save size={14} /><span>Save layout</span></button>
        </div>
        <div className="ly-workbench-toolbar-end">
          {layoutMessage && <span role="status" className="ly-workbench-status">{layoutMessage}</span>}
          <button type="button" aria-label="Add panel" className="ly-workbench-toolbar-button ly-workbench-add" onClick={() => { catalogTargetGroup.current = null; setCatalogQuery(""); setCatalogOpen(true); }}><Plus size={15} /><span>Add panel</span></button>
        </div>
      </header>
      <div className="ly-workbench-main">
        {activityItems.length > 0 && <nav className="ly-workbench-activity" aria-label="Workspace views">
          {activityItems.map((item) => <button type="button" key={item.type} aria-label={item.label} aria-pressed={activeType === item.type} title={item.label} onClick={() => { const definition = definitions.find((entry) => entry.id === item.type); if (definition) focusDefinition(definition); }}><span>{item.icon}</span><small>{item.label}</small></button>)}
        </nav>}
        <div className="ly-workbench-canvas">
          <DockviewReact
            components={{ "lycium-workbench-panel": PanelContent }}
            rightHeaderActionsComponent={GroupPanelActions}
            onReady={handleReady}
            popoutUrl={popoutUrl}
            className="lycium-dockview-theme"
            defaultRenderer="always"
            proportionalLayout
            dndStrategy="pointer"
            getTabContextMenuItems={() => ["close", "closeOthers", "closeAll", "separator", "maximize", "float", "popout"]}
          />
        </div>
      </div>
      {catalogOpen && <div className="ly-workbench-catalog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCatalogOpen(false); }}>
        <section className="ly-workbench-catalog" role="dialog" aria-modal="true" aria-label="Add a workspace panel">
          <header><div><strong>Add panel</strong><span>Open another view in this workspace.</span></div><button type="button" aria-label="Close panel catalog" onClick={() => setCatalogOpen(false)}><X size={16} /></button></header>
          <label className="ly-workbench-catalog-search"><Search size={15} /><input autoFocus type="search" value={catalogQuery} onChange={(event) => setCatalogQuery(event.target.value)} placeholder="Search panels…" aria-label="Search panels" /></label>
          <div className="ly-workbench-catalog-list">{filteredDefinitions.map((definition) => <button type="button" key={definition.id} onClick={() => openDefinition(definition)}><span><strong>{definition.title}</strong><small>{definition.description}</small></span><Plus size={15} /></button>)}{!filteredDefinitions.length && <p>No matching panels.</p>}</div>
        </section>
      </div>}
    </section>
  </WorkbenchContext.Provider>;
}
