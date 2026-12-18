import StandaloneToolBoundary from "../../../components/Tools/StandaloneToolBoundary";
import { withToolRobots } from "../../../toolReleaseMetadata";
import type { Metadata } from "next";
import PlannerApp from "../../../components/Planner/PlannerApp";

export const metadata: Metadata = withToolRobots("planner", {
  title: "Planner | Lycium",
  description: "General-purpose calendar, task inbox, and timeboxing Studio for classes, work, and life planning.",
});

export default function PlannerPage() {
  return <StandaloneToolBoundary toolId="planner"><PlannerApp /></StandaloneToolBoundary>;
}
