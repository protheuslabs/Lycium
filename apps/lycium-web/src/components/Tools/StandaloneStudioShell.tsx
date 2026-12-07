"use client";

import type { ReactNode } from "react";
import TopBar from "../TopBar/TopBar";
import { useSupabaseCourseAuth } from "../../hooks/useSupabaseCourseAuth";
import "./standaloneStudioShell.css";

export default function StandaloneStudioShell({ children }: { children: ReactNode }) {
  const auth = useSupabaseCourseAuth();
  return <div className="standalone-studio-shell"><TopBar currentPage="tools" auth={auth}/><div className="standalone-studio-content">{children}</div></div>;
}
