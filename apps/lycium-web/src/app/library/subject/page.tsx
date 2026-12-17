import type { Metadata } from "next";
import LibrarySubjectPage from "../../../components/Library/LibrarySubjectPage";

export const metadata: Metadata = {
  title: "Browse a Subject | Lycium Library",
  description: "Browse Library publications by academic subject.",
};

export default function LibrarySubjectRoute() {
  return <LibrarySubjectPage />;
}
