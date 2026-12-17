"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import TopBar from "../TopBar/TopBar";
import { useSupabaseCourseAuth } from "../../hooks/useSupabaseCourseAuth";
import { PLATFORM_RELEASE_CONFIG, landingPath, sectionAvailable, type PlatformSection } from "../../platformReleasePolicy";

export default function SectionAvailability({ section, children }: { section: PlatformSection; children: ReactNode }) {
  const auth = useSupabaseCourseAuth();
  const config = PLATFORM_RELEASE_CONFIG.sections[section];
  if (sectionAvailable(section, PLATFORM_RELEASE_CONFIG, { authenticated: Boolean(auth.session) })) return children;
  if (auth.restoring && config.authorization === "authenticated") return <p role="status">Restoring session…</p>;
  return <><TopBar auth={auth}/><main id="main-content" className="utility-page-main">
    <h1>{config.label} is unavailable</h1><p>This section is not available in the current release.</p>
    {config.authorization === "authenticated" && !auth.session && <p>Sign in through the account menu to check access.</p>}
    {landingPath() !== "/" && <Link href={landingPath()}>Return to Lycium</Link>}
  </main></>;
}
