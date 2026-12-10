import type { Metadata } from "next";
import PlannerApp from "../../../components/Planner/PlannerApp";

export const metadata: Metadata = {
  title: "Planner | Lycium",
  description: "General-purpose calendar, task inbox, and timeboxing Studio for classes, work, and life planning.",
};

export default function PlannerPage() {
  return <PlannerApp />;
}
