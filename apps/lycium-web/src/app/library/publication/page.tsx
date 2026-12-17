import type { Metadata } from "next";
import LibraryPublicationDetailPage from "../../../components/Library/LibraryPublicationDetailPage";

export const metadata: Metadata = {
  title: "Publication | Lycium Library",
  description: "Publication details, editions, sources, and reading access in Lycium Library.",
};

export default function LibraryPublicationRoute() {
  return <LibraryPublicationDetailPage />;
}
