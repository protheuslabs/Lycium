"use client";

import { useEffect, useState } from "react";
import { DEFAULT_QUICK_TOOLS_PREFERENCES, readQuickToolsPreferences, writeQuickToolsPreferences, type QuickToolsPreferences } from "./quickToolsPreferences";
import { UTILITY_REGISTRY } from "./utilityRegistry";
import PinnedUtilitiesControl from "./PinnedUtilitiesControl";

const ids = UTILITY_REGISTRY.map(item => item.id);

export default function QuickToolsSettings() {
  const [preferences, setPreferences] = useState<QuickToolsPreferences>(DEFAULT_QUICK_TOOLS_PREFERENCES);
  useEffect(() => { setPreferences(readQuickToolsPreferences(ids)); }, []);
  const update = (next: QuickToolsPreferences) => setPreferences(writeQuickToolsPreferences(next, ids));
  return <section className="settings-section quick-tools-settings" aria-labelledby="settings-quick-tools">
    <h2 id="settings-quick-tools">Quick Tools</h2>
    <p>Choose how utilities are organized in the Quick Tools launcher. Pins stay in your chosen order.</p>
    <label className="quick-tools-settings-mode">Display order
      <select value={preferences.displayMode} onChange={event => update({ ...preferences, displayMode: event.target.value as QuickToolsPreferences["displayMode"] })}>
        <option value="hybrid">Hybrid</option><option value="pinned">Pinned</option><option value="recent">Recently used</option><option value="frequent">Frequently used</option>
      </select>
    </label>
    <PinnedUtilitiesControl preferences={preferences} onChange={update}/>
    <button type="button" className="quick-tools-reset" onClick={() => update(DEFAULT_QUICK_TOOLS_PREFERENCES)}>Reset Quick Tools preferences</button>
  </section>;
}
