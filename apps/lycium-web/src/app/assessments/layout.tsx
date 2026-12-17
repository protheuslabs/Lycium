import type { ReactNode } from "react";
import SectionAvailability from "../../components/Tools/SectionAvailability";
import { PLATFORM_RELEASE_CONFIG, sectionAvailable } from "../../platformReleasePolicy";

export const metadata = sectionAvailable("assessments", PLATFORM_RELEASE_CONFIG) ? {} : { robots: { index: false, follow: true } };
export default function Layout({ children }: { children: ReactNode }) {
  return <SectionAvailability section="assessments">{children}</SectionAvailability>;
}
