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
    const measure = () => {
      const width = root.clientWidth || root.getBoundingClientRect().width;
      const height = root.clientHeight || root.getBoundingClientRect().height;
      setBox(current => current.width === width && current.height === height ? current : { width, height });
    };
    const observer = new ResizeObserver(entries => {
      const entry = entries[0];
      if (entry) setBox(current => current.width === entry.contentRect.width && current.height === entry.contentRect.height ? current : { width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(root);
    measure();
    window.addEventListener("resize", measure);
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); };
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
