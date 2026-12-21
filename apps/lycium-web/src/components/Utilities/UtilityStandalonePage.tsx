"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import TopBar from "../TopBar/TopBar";
import { useSupabaseCourseAuth } from "../../hooks/useSupabaseCourseAuth";
import { getUtility, UTILITY_REGISTRY } from "./utilityRegistry";
import type { UnitCategory } from "./utilityModel";
import ToolWorkspaceHeader from "../Tools/ToolWorkspaceHeader";
import { ToolAvailabilityNotice, useToolAvailability } from "../Tools/ToolAvailabilityNotice";
import { filterApplications } from "../../releaseVisibility";

export function UtilityStandalonePage({ utilityId }: { utilityId: string }) {
  const auth = useSupabaseCourseAuth();
  const availability = useToolAvailability(utilityId);
  const utility = getUtility(utilityId);
  const [ready, setReady] = useState(false);
  const [initialInput, setInitialInput] = useState("");
  const [initialCategory, setInitialCategory] = useState<UnitCategory | undefined>();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setInitialInput(params.get("value") ?? params.get("q") ?? "");
    const category = params.get("category") as UnitCategory | null;
    if (category) setInitialCategory(category);
    setReady(true);
  }, []);

  if (!utility) return <div className="utility-page"><TopBar currentPage="tools" auth={auth}/><main className="utility-page-main" id="main-content"><h1>Utility not found</h1><Link href="/tools">Browse tools</Link></main></div>;
  if (!availability.accessible) return <div className="utility-page"><TopBar currentPage="tools" auth={auth}/><ToolAvailabilityNotice {...availability}/></div>;
  const related = filterApplications(UTILITY_REGISTRY, item => item.id, "recommendations").filter(item => item.id !== utility.id && item.subject === utility.subject).slice(0, 4);

  const isFullWorkspace = utility.id === "notebook-studio" || utility.id === "3d-studio" || utility.id === "database-studio" || utility.id === "audio-editor" || utility.id === "job-tracker";
  const pageClass = utility.id === "notebook-studio" ? "utility-page utility-page-notebook" : utility.id === "3d-studio" ? "utility-page utility-page-3d-studio" : utility.id === "database-studio" ? "utility-page utility-page-database-studio" : utility.id === "audio-editor" ? "utility-page utility-page-audio-studio" : "utility-page";

  return <div className={pageClass}>
    <TopBar currentPage="tools" auth={auth} />
    <ToolWorkspaceHeader
      title={utility.name}
      icon={<utility.icon size={18} aria-hidden="true" />}
      standaloneHref={utility.route}
      help={{
        summary: utility.description,
        privacy: "Runs locally in your browser alongside Lycium courses and interactive tools.",
      }}
      compact
    />
    <main id="main-content" className="utility-page-main" tabIndex={-1}>
      <div className="utility-page-content">
        <section className={`utility-page-workspace utility-id-${utility.id}`} aria-label={utility.name} data-utility-ready={ready ? "true" : undefined}>
          <utility.component initialInput={initialInput} initialCategory={initialCategory}/>
        </section>
        {!isFullWorkspace && related.length > 0 && (
          <div className="utility-page-details">
            <section className="utility-related">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "1rem" }}>
                <h2>More tools like this</h2>
                <Link href="/tools" style={{ fontSize: "0.82rem" }}>Browse all tools</Link>
              </div>
              <div>{related.map(item=><Link key={item.id} href={item.route}><item.icon size={16} aria-hidden="true"/><span>{item.name}</span></Link>)}</div>
            </section>
          </div>
        )}
      </div>
    </main>
  </div>;
}
