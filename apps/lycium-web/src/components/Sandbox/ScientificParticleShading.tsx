"use client";

import React, { useId } from "react";
import "./scientificParticleShading.css";

type Props = { radius: number; className?: string };

export default function ScientificParticleShading({ radius, className = "" }: Props) {
  const gradientId = `particle-shading-${useId().replaceAll(":","")}`;
  return <g className={`scientific-particle-shading ${className}`.trim()} aria-hidden="true">
    <defs><radialGradient id={gradientId} cx="28%" cy="22%" r="78%">
      <stop offset="0%" stopColor="white" stopOpacity=".82"/>
      <stop offset="18%" stopColor="white" stopOpacity=".42"/>
      <stop offset="48%" stopColor="white" stopOpacity=".04"/>
      <stop offset="78%" stopColor="#020617" stopOpacity=".12"/>
      <stop offset="100%" stopColor="#020617" stopOpacity=".5"/>
    </radialGradient></defs>
    <circle className="scientific-particle-sphere" r={radius} fill={`url(#${gradientId})`}/>
    <ellipse className="scientific-particle-specular" cx={-radius * .32} cy={-radius * .38} rx={radius * .22} ry={radius * .13}/>
  </g>;
}
