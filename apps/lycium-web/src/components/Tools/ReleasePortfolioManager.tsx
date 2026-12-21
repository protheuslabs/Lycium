"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { TOOL_REGISTRY } from "./toolRegistry";
import { APPLICATION_RELEASE_METADATA } from "../../releaseVisibility";
import { buildReleaseReport } from "../../releasePortfolio";
import { createPlatformReleaseConfig, DISTRIBUTION_STATES, landingPath, navigationSections, PLATFORM_RELEASE_CONFIG,
  PLATFORM_SECTIONS, RELEASE_PROFILES, validatePlatformReleaseConfig, type PlatformReleaseConfig,
  type DistributionOverride } from "../../platformReleasePolicy";

export default function ReleasePortfolioManager() {
  const [draft, setDraft] = useState<PlatformReleaseConfig>(PLATFORM_RELEASE_CONFIG);
  const [filter, setFilter] = useState("");
  const [state, setState] = useState("all");
  const [maturity, setMaturity] = useState("all");
  const [category, setCategory] = useState("all");
  const [verification, setVerification] = useState("all");
  const [priority, setPriority] = useState("all");
  const [score, setScore] = useState("all");
  const [missing, setMissing] = useState(false);
  const [critical, setCritical] = useState(false);
  const [candidate, setCandidate] = useState(false);
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [appId, setAppId] = useState("");
  const [overrideState, setOverrideState] = useState<DistributionOverride["state"]>("unlisted");
  const [author, setAuthor] = useState("");
  const [reason, setReason] = useState("");
  const [expires, setExpires] = useState("");
  const [message, setMessage] = useState("");
  const report = useMemo(() => buildReleaseReport(TOOL_REGISTRY, draft), [draft]);
  const rows = report.rows.filter(row => row.name.toLowerCase().includes(filter.toLowerCase()) &&
    (state === "all" || row.release === state) && (maturity === "all" || row.maturity === maturity) &&
    (category === "all" || row.subject === category) && (priority === "all" || row.priority === priority) && (verification === "all" || row.verification === verification) &&
    (score === "all" || (score === "unscored" ? row.qualityScore === null : row.qualityScore !== null && row.qualityScore >= Number(score))) &&
    (!missing || row.missingCapabilities.length > 0) &&
    (!critical || row.criticalIssues.length > 0 || row.regression?.suppress) && (!candidate || row.launchCandidate));
  function download(value: unknown, name: string) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = name; anchor.click(); URL.revokeObjectURL(url);
  }
  function updateSection(id: (typeof PLATFORM_SECTIONS)[number], patch: Partial<PlatformReleaseConfig["sections"][typeof id]>) {
    setDraft(previous => ({ ...previous, sections: { ...previous.sections, [id]: { ...previous.sections[id], ...patch } } }));
  }
  function exportConfig() {
    try { download(validatePlatformReleaseConfig(draft), "lycium-release-config.json"); setMessage("Validated configuration exported."); }
    catch (error) { setMessage(String(error)); }
  }
  function exportOverride() {
    if (!appId || !author.trim() || !reason.trim() || (expires && Date.parse(expires) <= Date.now())) {
      setMessage("Select an application and provide an author, reason and future expiration."); return;
    }
    const previousState = APPLICATION_RELEASE_METADATA[appId]?.distribution?.state ?? "internal";
    if (previousState === "retired") { setMessage("Retired applications cannot be restored by an override."); return; }
    const override: DistributionOverride = { state: overrideState, previousState, author: author.trim(), reason: reason.trim(),
      date: new Date().toISOString(), ...(expires ? { expiresAt: new Date(expires).toISOString() } : {}) };
    download({ [appId]: override }, "lycium-release-override.json"); setMessage("Override proposal exported for review.");
  }
  const nav = navigationSections(draft);
  return <main id="main-content" className="release-manager">
    <h1>Release visibility</h1><p>Preview and export proposals. Changes here do not alter production or grant authorization.</p>
    <p role="status">{message}</p>
    <section><h2>Platform preview</h2>
      <label>Profile <select value={draft.profile} onChange={e => setDraft(createPlatformReleaseConfig(e.target.value as PlatformReleaseConfig["profile"]))}>{RELEASE_PROFILES.map(p => <option key={p}>{p}</option>)}</select></label>
      <label>Landing <select value={draft.landing} onChange={e => setDraft({ ...draft, landing: e.target.value as PlatformReleaseConfig["landing"] })}><option value="home">Homepage</option>{PLATFORM_SECTIONS.map(id => <option key={id} value={id}>{draft.sections[id].label}</option>)}</select></label>
      <label><input type="checkbox" checked={draft.omitSingleNavigation} onChange={e => setDraft({ ...draft, omitSingleNavigation: e.target.checked })}/> Hide single navigation tab</label>
      {PLATFORM_SECTIONS.map(id => <fieldset key={id}><legend>{draft.sections[id].label}</legend>
        {(["enabled", "public", "navigation", "landing"] as const).map(key => <label key={key}><input type="checkbox" checked={draft.sections[id][key]} onChange={e => updateSection(id, { [key]: e.target.checked })}/> {key} </label>)}
        <label>Order <input type="number" value={draft.sections[id].order} onChange={e => updateSection(id, { order: Number(e.target.value) })}/></label>
        <label>Name <input value={draft.sections[id].label} onChange={e => updateSection(id, { label: e.target.value })}/></label>
        <label>Release <select value={draft.sections[id].release} onChange={e => updateSection(id, { release: e.target.value as "internal" | "preview" | "public" })}>{["internal","preview","public"].map(x => <option key={x}>{x}</option>)}</select></label>
        <label>Authorization <select value={draft.sections[id].authorization} onChange={e => updateSection(id, { authorization: e.target.value as "none" | "authenticated" | "operator" })}>{["none","authenticated","operator"].map(x => <option key={x}>{x}</option>)}</select></label>
      </fieldset>)}
      <div><button onClick={() => setViewport("desktop")}>Desktop preview</button> <button onClick={() => setViewport("mobile")}>Mobile preview</button></div>
      <div style={{ maxWidth: viewport === "mobile" ? 360 : 900, border: "1px solid currentColor", padding: 12 }} aria-label="Navigation preview">
        <strong>LYCIUM</strong> {!(draft.omitSingleNavigation && nav.length <= 1) && nav.map(id => <span key={id}> · {draft.sections[id].label}</span>)}
        <p>Landing {landingPath(draft)} · Search · Account</p>
      </div>
      <button onClick={exportConfig}>Export configuration</button>
    </section>
    <section><h2>Portfolio</h2><p>{report.total} registered · {report.unassessed} unassessed</p>
      <label>Search <input value={filter} onChange={e => setFilter(e.target.value)}/></label>
      <label>Release <select value={state} onChange={e => setState(e.target.value)}><option value="all">All</option>{DISTRIBUTION_STATES.map(x => <option key={x}>{x}</option>)}</select></label>
      <label>Maturity <select value={maturity} onChange={e => setMaturity(e.target.value)}>{["all","unassessed","M0","M1","M2","M3","M4","M5"].map(x => <option key={x}>{x}</option>)}</select></label>
      <label>Category <select value={category} onChange={e => setCategory(e.target.value)}>{["all",...new Set(TOOL_REGISTRY.map(x => x.subject))].map(x => <option key={x}>{x}</option>)}</select></label>
      <label>Verification <select value={verification} onChange={e => setVerification(e.target.value)}>{["all","unverified","provisional","verified"].map(x => <option key={x}>{x}</option>)}</select></label>
      <label>Priority <select value={priority} onChange={e => setPriority(e.target.value)}>{["all", ...new Set(report.rows.map(row => row.priority).filter((value): value is string => Boolean(value)))].map(x => <option key={x}>{x}</option>)}</select></label>
      <label>Quality score <select value={score} onChange={e => setScore(e.target.value)}>{["all","unscored","1","2","3","4","5"].map(x => <option key={x} value={x}>{x === "all" || x === "unscored" ? x : `At least ${x}`}</option>)}</select></label>
      <label><input type="checkbox" checked={missing} onChange={e => setMissing(e.target.checked)}/> Recorded capability gaps</label>
      <label><input type="checkbox" checked={critical} onChange={e => setCritical(e.target.checked)}/> Critical issues</label>
      <label><input type="checkbox" checked={candidate} onChange={e => setCandidate(e.target.checked)}/> Launch candidates</label>
      <button onClick={() => download(report, "lycium-release-report.json")}>Export report</button>
      <ul>{rows.map(row => <li key={row.id}><strong>{row.name}</strong> · {row.subject} · {row.maturity} · {row.release}
        <p>Verification {row.verification} · Review {row.lastReview ?? "none"} · Production {row.productionVerification ?? "none"} · Evidence {row.evidenceDimensions}/8 · Public eligible {row.eligibleForPublic ? "yes" : "no"}</p>
        <p>{row.recommendedAction}. {row.reasons.join(" ")}</p></li>)}</ul>
    </section>
    <section><h2>Propose an override</h2>
      <label>Application <select value={appId} onChange={e => setAppId(e.target.value)}><option value="">Select</option>{TOOL_REGISTRY.map(x => <option value={x.id} key={x.id}>{x.name}</option>)}</select></label>
      <label>State <select value={overrideState} onChange={e => setOverrideState(e.target.value as DistributionOverride["state"])}>{DISTRIBUTION_STATES.map(x => <option key={x}>{x}</option>)}</select></label>
      <label>Operator <input value={author} onChange={e => setAuthor(e.target.value)}/></label>
      <label>Reason and evidence <input value={reason} onChange={e => setReason(e.target.value)}/></label>
      <label>Expires <input type="date" value={expires} onChange={e => setExpires(e.target.value)}/></label>
      <button onClick={exportOverride}>Export override proposal</button>
    </section><Link href="/tools">Back to tools</Link>
  </main>;
}
