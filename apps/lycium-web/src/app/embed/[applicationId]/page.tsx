import type { Metadata } from "next";
import EmbedApplicationPage from "../../../components/Embedding/EmbedApplicationPage";
import { isEmbedApplicationId, type EmbedApplicationId } from "../../../components/Embedding/embedProtocol";

export const metadata: Metadata = { title: "Lycium Embed", robots: { index: false, follow: false } };
export const dynamicParams = false;

export function generateStaticParams() {
  return (["periodic-table", "atom-studio", "molecule-studio", "reaction-studio", "blackboard", "slideshow", "assessment", "library-reader", "video-player", "particle-studio"] satisfies EmbedApplicationId[]).map(applicationId => ({ applicationId }));
}

export default async function NativeEmbedRoute({ params }: { params: Promise<{ applicationId: string }> }) {
  const { applicationId } = await params;
  if (!isEmbedApplicationId(applicationId)) return <main>This Lycium application is not available for embedding.</main>;
  return <EmbedApplicationPage applicationId={applicationId} />;
}
