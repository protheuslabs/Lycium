"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { fitProportionally } from "./proportionalLayout";

type Props = { width: number; height: number; children: ReactNode; className?: string };

/** Fits an application's fixed logical canvas uniformly inside its allocated viewport. */
export default function ProportionalViewport({ width, height, children, className = "" }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new ResizeObserver(entries => {
      const entry = entries[0];
      if (entry) setBox({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  const fit = fitProportionally(box.width, box.height, width, height);
  const style = {
    width,
    height,
    transform: `scale(${fit.scale})`,
    left: fit.left,
    top: fit.top,
    visibility: fit.scale > 0 ? "visible" : "hidden",
  } as CSSProperties;

  return <div ref={rootRef} className={`lycium-proportional-viewport ${className}`.trim()} data-logical-width={width} data-logical-height={height}>
    <div className="lycium-proportional-viewport-content" style={style}>{children}</div>
  </div>;
}
