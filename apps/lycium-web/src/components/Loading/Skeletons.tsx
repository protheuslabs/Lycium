import type { CSSProperties, ReactNode } from "react";
import "./skeletons.css";

type SkeletonProps = { className?: string; width?: CSSProperties["width"]; height?: CSSProperties["height"]; rounded?: boolean; style?: CSSProperties };

export function Skeleton({ className = "", width, height, rounded = false, style }: SkeletonProps) {
  return <span aria-hidden="true" className={`lycium-skeleton ${rounded ? "is-rounded" : ""} ${className}`.trim()} style={{ width, height, ...style }} />;
}
export function SkeletonText({ lines = 2 }: { lines?: number }) {
  return <span aria-hidden="true" className="lycium-skeleton-text">{Array.from({ length: lines }, (_, index) => <Skeleton key={index} className={index === lines - 1 ? "is-short" : ""} height=".78rem" />)}</span>;
}
export function SkeletonImage({ className = "", ratio = "16 / 9", width, height }: { className?: string; ratio?: string; width?: CSSProperties["width"]; height?: CSSProperties["height"] }) {
  return <Skeleton className={`lycium-skeleton-image ${className}`} width={width} height={height} style={{ aspectRatio: ratio }} />;
}
function Card({ kind }: { kind: string }) { return <article aria-hidden="true" className={`lycium-card-skeleton ${kind}`}><SkeletonImage ratio={kind === "book" ? ".98" : kind === "assessment" ? "2.2 / 1" : "16 / 9"}/><div><Skeleton height=".85rem" width="38%"/><Skeleton height="1.1rem" width="72%"/><SkeletonText lines={2}/></div></article>; }
export function CourseCardSkeleton() { return <Card kind="course"/>; }
export function BookCardSkeleton() { return <Card kind="book"/>; }
export function AssessmentCardSkeleton() { return <Card kind="assessment"/>; }
export function ContinueLearningSkeleton() { return <article aria-hidden="true" className="lycium-continue-skeleton"><SkeletonImage/><div><Skeleton height=".8rem" width="22%"/><Skeleton height="1.1rem" width="55%"/><SkeletonText lines={1}/><Skeleton height=".35rem"/></div></article>; }
export function ListRowSkeleton() { return <div aria-hidden="true" className="lycium-list-row-skeleton"><Skeleton rounded width="2rem" height="2rem"/><div><Skeleton height=".85rem" width="40%"/><Skeleton height=".7rem" width="68%"/></div></div>; }
export function PresentationSkeleton() { return <div aria-hidden="true" className="lycium-presentation-skeleton"><Skeleton width="26%" height=".8rem"/><Skeleton width="72%" height="2rem"/><Skeleton width="88%" height=".9rem"/><SkeletonImage/></div>; }
export function WorkspaceSkeleton({ children }: { children?: ReactNode }) { return <div aria-hidden="true" className="lycium-workspace-skeleton">{children ?? <><Skeleton height="2rem" width="34%"/><Skeleton height="2.5rem"/><SkeletonImage ratio="16 / 10"/></>}</div>; }
