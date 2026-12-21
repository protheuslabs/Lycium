"use client";

import type { ReactNode } from "react";
import TopBar from "../TopBar/TopBar";
import { useSupabaseCourseAuth } from "../../hooks/useSupabaseCourseAuth";
import "./standaloneStudioShell.css";
import { ToolAvailabilityNotice, useToolAvailability } from "./ToolAvailabilityNotice";

export default function StandaloneStudioShell({ children, toolId }: { children: ReactNode; toolId: string }) {
  const auth = useSupabaseCourseAuth();
  const availability = useToolAvailability(toolId);
  return <div className="standalone-studio-shell"><TopBar currentPage="tools" auth={auth}/><div className="standalone-studio-content">{availability.accessible ? children : <ToolAvailabilityNotice {...availability}/>}</div></div>;
}
