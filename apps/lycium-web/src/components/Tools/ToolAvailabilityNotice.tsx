"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { standaloneVisibility } from "../../releaseVisibility";

export function useToolAvailability(id: string) {
  const [earlyAccess, setEarlyAccess] = useState(false);
  useEffect(() => {
    const update = () => setEarlyAccess(localStorage.getItem("lycium-early-access") === "true");
    update();
    window.addEventListener("lycium-release-preferences", update);
    window.addEventListener("storage", update);
    return () => { window.removeEventListener("lycium-release-preferences", update); window.removeEventListener("storage", update); };
  }, []);
  return { ...standaloneVisibility(id, { earlyAccess }), enableEarlyAccess: () => {
    localStorage.setItem("lycium-early-access", "true");
    window.dispatchEvent(new Event("lycium-release-preferences"));
  } };
}

export function ToolAvailabilityNotice({ state, enableEarlyAccess }: { state: string; enableEarlyAccess: () => void }) {
  return <main id="main-content" className="utility-page-main"><h1>Application unavailable</h1>
    <p>{state === "retired" ? "This application has been retired. Existing exported work remains yours." :
      state === "early-access" ? "This application is in early access and may have limitations." : "This application is not currently available for public use."}</p>
    {state === "early-access" && <button type="button" onClick={enableEarlyAccess}>Opt into early access</button>}
    <p><Link href="/tools">Browse available tools</Link></p></main>;
}
