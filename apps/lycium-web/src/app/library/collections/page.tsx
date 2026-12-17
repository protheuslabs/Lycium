import type { Metadata } from "next";
import LibraryCollectionsPage from "../../../components/Library/LibraryCollectionsPage";

export const metadata: Metadata = {
  title: "My Collections | Lycium Library",
  description: "Organize Library publications into personal reading and research collections.",
};

export default function LibraryCollectionsRoute() {
  return <LibraryCollectionsPage />;
}
