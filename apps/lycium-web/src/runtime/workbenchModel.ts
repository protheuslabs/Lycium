export type WorkbenchDirection = "left" | "right" | "above" | "below" | "within";

export interface WorkbenchPanelPlacement {
  id: string;
  type: string;
  title: string;
  direction?: WorkbenchDirection;
  referencePanelId?: string;
}

export interface WorkbenchPreset {
  id: string;
  label: string;
  placements: WorkbenchPanelPlacement[];
}

export interface WorkbenchPanelDefinition {
  id: string;
  title: string;
  description: string;
  keywords: string[];
  multiple?: boolean;
}

export interface WorkbenchPanelParams {
  type: string;
  instanceId: string;
}

export function validateWorkbenchPreset(
  preset: WorkbenchPreset,
  supportedPanelTypes: ReadonlySet<string>,
): string[] {
  const errors: string[] = [];
  const panelIds = new Set<string>();
  for (const panel of preset.placements) {
    if (panelIds.has(panel.id)) errors.push(`Duplicate panel id: ${panel.id}`);
    panelIds.add(panel.id);
    if (!supportedPanelTypes.has(panel.type)) errors.push(`Unsupported panel type: ${panel.type}`);
    if (panel.referencePanelId && !panelIds.has(panel.referencePanelId)) {
      errors.push(`Panel ${panel.id} references a panel that must be placed earlier: ${panel.referencePanelId}`);
    }
    if (panel.referencePanelId && !panel.direction) errors.push(`Panel ${panel.id} needs a direction.`);
  }
  return errors;
}

export function isWorkbenchLayoutCompatible(layout: unknown, supportedPanelTypes: ReadonlySet<string>): boolean {
  if (!layout || typeof layout !== "object") return false;
  let sawPanel = false;
  let compatible = true;
  const visit = (value: unknown) => {
    if (!value || typeof value !== "object" || !compatible) return;
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    const record = value as Record<string, unknown>;
    if ((record.component ?? record.contentComponent) === "lycium-workbench-panel") {
      sawPanel = true;
      const params = record.params as Record<string, unknown> | undefined;
      if (typeof params?.type !== "string" || !supportedPanelTypes.has(params.type)) compatible = false;
    }
    Object.values(record).forEach(visit);
  };
  visit(layout);
  return sawPanel && compatible;
}

export function makeWorkbenchPanelId(type: string, sequence: number): string {
  return `${type}-${sequence}`;
}
