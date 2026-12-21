import { notFound } from "next/navigation";
import ReleasePortfolioManager from "../../../components/Tools/ReleasePortfolioManager";

export const metadata = { title: "Release visibility preview | Lycium", robots: { index: false, follow: false } };
export default function Page() {
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_LYCIUM_ENABLE_RELEASE_PREVIEW !== "1") notFound();
  return <ReleasePortfolioManager/>;
}
