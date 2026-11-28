"use client";

import { useId } from "react";
import "./sandboxCanvasBackground.css";

type Props = { width: number; height: number; spacing?: number };

export default function SandboxCanvasBackground({width,height,spacing=24}:Props){
  const patternId=`sandbox-grid-${useId().replaceAll(":","")}`;
  return <><defs><pattern id={patternId} width={spacing} height={spacing} patternUnits="userSpaceOnUse"><circle className="sandbox-canvas-dot" cx="1.25" cy="1.25" r="1.25"/></pattern></defs><rect className="sandbox-canvas-background" width={width} height={height} fill={`url(#${patternId})`}/></>;
}
