import type { Metadata } from "next";
import { CodeStudioEmbed } from "../../../components/Utilities/CodeStudioEmbed";

export const metadata: Metadata = { title: "Code Studio example", robots: { index: false, follow: false } };

export default function CodeStudioEmbedPage() {
  return <CodeStudioEmbed />;
}
