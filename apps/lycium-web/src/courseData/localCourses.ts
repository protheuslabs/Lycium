import type { CourseEntry } from "../courseTypes";
import artifactProductionSample from "./persistentDemoCourse.json";

export const localCourses: CourseEntry[] = [{
  key: "general-chemistry-artifact-production-sample",
  title: artifactProductionSample.title,
  data: artifactProductionSample as CourseEntry["data"],
  source: "local",
  status: "ready_for_review",
}];
