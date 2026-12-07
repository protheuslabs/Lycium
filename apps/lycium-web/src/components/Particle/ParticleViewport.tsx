"use client";

import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import type { ParticleSimulationState } from "./particlePhysics";
import type { ParticlePopulation } from "./particleModel";

type Props = { state: ParticleSimulationState; populations: ParticlePopulation[]; selectedId?: string; showVectors: boolean; onSelect: (id?: string) => void };

export default function ParticleViewport({ state, populations, selectedId, showVectors, onSelect }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null), frameRef = useRef(0), latest = useRef({ state, populations, selectedId, showVectors });
  latest.current = { state, populations, selectedId, showVectors };
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const observer = new ResizeObserver(() => { cancelAnimationFrame(frameRef.current); frameRef.current = requestAnimationFrame(draw); });
    observer.observe(canvas);
    const draw = () => {
      const { state: simulation, populations: groups, selectedId: selected, showVectors: vectors } = latest.current;
      const bounds = canvas.getBoundingClientRect(), ratio = Math.min(2, window.devicePixelRatio || 1);
      const canvasWidth = Math.max(1, Math.round(bounds.width * ratio)), canvasHeight = Math.max(1, Math.round(bounds.height * ratio));
      if (canvas.width !== canvasWidth || canvas.height !== canvasHeight) { canvas.width = canvasWidth; canvas.height = canvasHeight; }
      context.setTransform(ratio, 0, 0, ratio, 0, 0); context.clearRect(0, 0, bounds.width, bounds.height);
      const css = getComputedStyle(canvas), background = css.getPropertyValue("--particle-canvas-bg").trim() || "#f4f7fb", boxFill = css.getPropertyValue("--particle-box-fill").trim() || "#ffffff";
      context.fillStyle = background; context.fillRect(0, 0, bounds.width, bounds.height);
      const scale = Math.min((bounds.width - 32) / simulation.width, (bounds.height - 32) / simulation.height), width = simulation.width * scale, height = simulation.height * scale;
      const left = (bounds.width - width) / 2, top = (bounds.height - height) / 2;
      context.save(); context.shadowColor = "#13253b24"; context.shadowBlur = 12; context.fillStyle = boxFill; context.fillRect(left, top, width, height); context.restore();
      context.strokeStyle = "var(--particle-box-stroke, #9baec5)"; context.lineWidth = 1.5; context.strokeRect(left, top, width, height);
      if (simulation.divider.enabled) { const x = left + simulation.divider.x * scale, middle = top + height / 2, gap = simulation.divider.gap * scale; context.beginPath(); context.moveTo(x, top); context.lineTo(x, middle-gap/2); context.moveTo(x, middle+gap/2); context.lineTo(x, top+height); context.strokeStyle = "var(--particle-divider, #60758e)"; context.lineWidth = 3; context.stroke(); }
      const colorById = new Map(groups.map(group => [group.id, group.color]));
      for (const particle of simulation.particles) {
        const x = left + particle.x * scale, y = top + particle.y * scale, radius = Math.max(2, particle.radius * scale), color = colorById.get(particle.populationId) ?? "#3982d1";
        const gradient = context.createRadialGradient(x-radius*.35, y-radius*.4, radius*.08, x, y, radius);
        gradient.addColorStop(0, "#ffffffb8"); gradient.addColorStop(.25, color); gradient.addColorStop(1, color);
        context.beginPath(); context.arc(x,y,radius,0,Math.PI*2); context.fillStyle=gradient; context.fill();
        context.strokeStyle = selected === particle.id ? "#f2b94b" : `${color}cc`; context.lineWidth = selected === particle.id ? 2.5 : .65; context.stroke();
        if (vectors) { context.beginPath(); context.moveTo(x,y); context.lineTo(x + particle.vx * scale * .16, y + particle.vy * scale * .16); context.strokeStyle = `${color}bb`; context.lineWidth = 1; context.stroke(); }
      }
      frameRef.current = requestAnimationFrame(draw);
    };
    frameRef.current = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frameRef.current); observer.disconnect(); };
  }, []);
  const selectAt = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget, rect = canvas.getBoundingClientRect(), scale = Math.min((rect.width-32)/state.width,(rect.height-32)/state.height), width=state.width*scale,height=state.height*scale,left=(rect.width-width)/2,top=(rect.height-height)/2;
    const x=(event.clientX-rect.left-left)/scale,y=(event.clientY-rect.top-top)/scale;
    const hit=[...state.particles].reverse().find(item=>Math.hypot(item.x-x,item.y-y)<=Math.max(item.radius,12)); onSelect(hit?.id);
  };
  return <canvas ref={canvasRef} className="particle-viewport-canvas" aria-label="Two dimensional hard-particle gas simulation. Select a particle to inspect it." onPointerDown={selectAt} />;
}
