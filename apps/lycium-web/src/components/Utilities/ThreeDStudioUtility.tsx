"use client";

import dynamic from "next/dynamic";
import type { UtilityComponentProps } from "./utilityRegistry";

const ThreeDStudioWorkspace = dynamic(
  () => import("./ThreeDStudioWorkspace").then(module => module.ThreeDStudioWorkspace),
  { ssr:false, loading:()=> <div className="lycium-3d-loading-page" role="status">Loading 3D Studio…</div> },
);

export function ThreeDStudioUtility(props:UtilityComponentProps) {
  return <ThreeDStudioWorkspace {...props}/>;
}
