import { RotateCcw } from "lucide-react";
import { CourseCardSkeleton, Skeleton, SkeletonText } from "../Loading/Skeletons";

export default function CourseLoadState({ error }: { error: boolean }) {
  return (
    <main id="main-content" className="learner-page-shell course-load-state" tabIndex={-1} aria-busy={!error}>
      {error ? <>
        <h1>Courses couldn't be loaded</h1>
        <button className="learner-primary-link" type="button" onClick={() => window.location.reload()}><RotateCcw size={18} aria-hidden="true" />Try again</button>
      </> : <section className="course-load-skeleton" aria-label="Loading courses"><div><Skeleton height="2rem" width="36%"/><SkeletonText lines={2}/></div><div className="learning-course-grid">{Array.from({length: 4},(_,index)=><CourseCardSkeleton key={index}/>)}</div><span className="sr-only" role="status">Loading courses</span></section>}
    </main>
  );
}
