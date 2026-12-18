import { withToolRobots } from "../../../toolReleaseMetadata";
import type { Metadata } from "next";
import { UtilityStandalonePage } from "../../../components/Utilities/UtilityStandalonePage";
import { getUtility, utilityStaticParams } from "../../../components/Utilities/utilityRegistry";

export function generateStaticParams() { return utilityStaticParams; }

export async function generateMetadata({ params }: { params: Promise<{ utilityId: string }> }): Promise<Metadata> {
  const { utilityId } = await params;
  const utility = getUtility(utilityId);
  return withToolRobots(utilityId, { title: utility ? `${utility.name} | Lycium` : "Utility | Lycium", description: utility?.description ?? "Educational utility from Lycium." });
}

export default async function UtilityPage({ params }: { params: Promise<{ utilityId: string }> }) {
  const { utilityId } = await params;
  return <UtilityStandalonePage utilityId={utilityId}/>;
}
