"use client";

import type { ReactNode } from "react";
import TopBar from "../TopBar/TopBar";
import { useSupabaseCourseAuth } from "../../hooks/useSupabaseCourseAuth";
import { ToolAvailabilityNotice, useToolAvailability } from "./ToolAvailabilityNotice";

export default function StandaloneToolBoundary({ toolId, children }: { toolId: string; children: ReactNode }) {
  const availability = useToolAvailability(toolId);
  const auth = useSupabaseCourseAuth();
  if (availability.accessible) return children;
  return <><TopBar currentPage="tools" auth={auth}/><ToolAvailabilityNotice {...availability}/></>;
}
