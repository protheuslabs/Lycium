"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import TopBar from "../TopBar/TopBar";
import { useSupabaseCourseAuth } from "../../hooks/useSupabaseCourseAuth";
import { getUtility, UTILITY_REGISTRY } from "./utilityRegistry";
import type { UnitCategory } from "./utilityModel";
import ToolOpenInNewTab from "../Tools/ToolOpenInNewTab";

export function UtilityStandalonePage({ utilityId }: { utilityId: string }) {
  const auth = useSupabaseCourseAuth();
  const utility = getUtility(utilityId);
  const [initialInput, setInitialInput] = useState("");
  const [initialCategory, setInitialCategory] = useState<UnitCategory | undefined>();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setInitialInput(params.get("value") ?? params.get("q") ?? "");
    const category = params.get("category") as UnitCategory | null;
    if (category) setInitialCategory(category);
  }, []);

  if (!utility) return <div className="utility-page"><TopBar currentPage="tools" auth={auth}/><main className="utility-page-main" id="main-content"><h1>Utility not found</h1><Link href="/tools">Browse tools</Link></main></div>;
  const related = UTILITY_REGISTRY.filter(item => item.id !== utility.id && item.subject === utility.subject);

  return <div className="utility-page">
    <TopBar currentPage="tools" auth={auth} />
    <main id="main-content" className="utility-page-main" tabIndex={-1}>
      <div className="utility-page-content">
        <nav className="utility-breadcrumb" aria-label="Breadcrumb"><Link href="/tools">Tools</Link><span aria-hidden="true">/</span><Link href="/tools?category=utilities">Utilities</Link><span aria-hidden="true">/</span><span aria-current="page">{utility.name}</span></nav>
        <header className="utility-page-intro"><div className="utility-page-icon"><utility.icon size={22} aria-hidden="true"/></div><div className="utility-page-intro-copy"><h1>{utility.name}</h1><p>{utility.description}</p></div><ToolOpenInNewTab href={utility.route} name={utility.name} className="utility-open-new-tab"/></header>
        <section className="utility-page-workspace" aria-label={utility.name}>
          <utility.component initialInput={initialInput} initialCategory={initialCategory}/>
        </section>
        <div className="utility-page-details">
          <section className="utility-about"><h2>About this utility</h2><p>{utility.description} Use it alongside Lycium courses and interactive tools to explore concepts and check your work.</p></section>
          {related.length > 0 && <section className="utility-related"><h2>Related tools</h2><div>{related.map(item=><Link key={item.id} href={item.route}><item.icon size={16} aria-hidden="true"/><span>{item.name}</span></Link>)}</div></section>}
        </div>
      </div>
    </main>
  </div>;
}
