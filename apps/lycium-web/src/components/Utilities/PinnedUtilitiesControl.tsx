"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { movePinnedQuickTool, type QuickToolsPreferences } from "./quickToolsPreferences";
import { UTILITY_REGISTRY } from "./utilityRegistry";

export default function PinnedUtilitiesControl({ preferences, onChange }: { preferences: QuickToolsPreferences; onChange: (next: QuickToolsPreferences) => void }) {
  const toggle = (id: string, checked: boolean) => onChange({
    ...preferences,
    pinnedIds: checked ? [...preferences.pinnedIds, id] : preferences.pinnedIds.filter(item => item !== id),
  });
  const move = (id: string, direction: -1 | 1) => onChange(movePinnedQuickTool(preferences, id, direction, UTILITY_REGISTRY.map(item => item.id)));

  return <fieldset className="quick-tools-pinned-control">
    <legend>Pin and order utilities</legend>
    {UTILITY_REGISTRY.map(item => {
      const index = preferences.pinnedIds.indexOf(item.id);
      return <div className="quick-tools-pinned-row" key={item.id}>
        <label><input type="checkbox" checked={index >= 0} onChange={event => toggle(item.id, event.target.checked)}/><span>{item.name}</span></label>
        {index >= 0 && <span className="quick-tools-order-controls">
          <button type="button" aria-label={`Move ${item.name} up`} title="Move up" disabled={index === 0} onClick={() => move(item.id, -1)}><ArrowUp size={14}/></button>
          <button type="button" aria-label={`Move ${item.name} down`} title="Move down" disabled={index === preferences.pinnedIds.length - 1} onClick={() => move(item.id, 1)}><ArrowDown size={14}/></button>
        </span>}
      </div>;
    })}
  </fieldset>;
}
