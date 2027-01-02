import type { Metadata } from "next";
import Script from "next/script";
import "../styles/tokens.css";
import "../index.css";
import "../App.css";
import "../components/TopBar/topBar.css";
import "../components/ContentView/contentView.css";
import "../components/ContentView/contentView.edit.css";
import "../components/Video/VideoBlock.css";
import "../components/Quiz/quiz.css";
import "../components/CourseCatalog/CourseCatalog.css";
import "../components/CourseCatalog/CourseCatalog.create.css";
import "../components/CourseCatalog/CourseCatalog.info.css";
import "../components/Dropdown/Dropdown.css";
import "../components/CatalogFooter/CatalogFooter.css";
import "../components/Sidebar/Sidebar.css";
import "../components/SettingsModal/SettingsModal.css";
import "../components/SettingsModal/SettingsModal.theme.css";
import "../components/Legal/LegalPage.css";
import "../components/ContentView/readerAssessments.css";
import "../components/LearnerPages/learnerPages.css";
import "../components/CourseCard/courseCard.css";
import "../styles/mainPageControls.css";
import "../components/Tools/tools.css";
import "../components/Utilities/quickTools.css";
import "katex/dist/katex.min.css";
import ThemeModeSync from "../components/ThemeModeSync";
import { ProductivityAudioHost } from "../components/Utilities/FocusProductivityUtilities";

export const metadata: Metadata = {
  title: "Lycium",
  description: "Explore courses, build understanding, and keep learning with Lycium.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://protheuslabs.github.io/Lycium/"),
  robots: { index: true, follow: true },
  openGraph: { siteName: "Lycium", type: "website", locale: "en_US" },
};

const themeBootstrapScript = `
(() => {
  try {
    const storedMode = window.localStorage.getItem("lycium-theme-mode");
    const mode = storedMode === "light" || storedMode === "dark" || storedMode === "auto" ? storedMode : "auto";
    const resolvedTheme = mode === "auto"
      ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
      : mode;
    document.documentElement.setAttribute("data-theme", resolvedTheme);
    document.documentElement.setAttribute("data-theme-mode", mode);
    document.documentElement.style.colorScheme = resolvedTheme;
  } catch {
    document.documentElement.setAttribute("data-theme", "light");
    document.documentElement.setAttribute("data-theme-mode", "auto");
    document.documentElement.style.colorScheme = "light";
  }
})();
`;

const buildSha = process.env.NEXT_PUBLIC_LYCIUM_BUILD_SHA ?? "development";

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="lycium-build-sha" content={buildSha} />
        <Script
          id="lycium-theme-bootstrap"
          strategy="beforeInteractive"
        >
          {themeBootstrapScript}
        </Script>
      </head>
      <body data-build-sha={buildSha}>
        <ThemeModeSync />
        {children}
        <ProductivityAudioHost />
      </body>
    </html>
  );
}
