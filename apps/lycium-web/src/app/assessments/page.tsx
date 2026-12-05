import type { Metadata } from "next";
import AssessmentApplication from "../../components/Assessments/AssessmentApplication";

export const metadata: Metadata = { title: "Assessments | Lycium" };

export default function AssessmentsPage() {
  return <AssessmentApplication />;
}
