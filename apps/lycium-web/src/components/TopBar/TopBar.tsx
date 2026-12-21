"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { BookOpen, ClipboardCheck, LayoutDashboard, Library, Menu, NotebookPen, Wrench } from "lucide-react";
import Link from "next/link";
import Modal from "../Modal/Modal";
import SiteSearch from "./SiteSearch";
import SiteOptions from "./SiteOptions";
import QuickToolsLauncher from "../Utilities/QuickToolsLauncher";
import { isReleaseVisible } from "../../releaseVisibility";
import { landingPath, navigationSections, PLATFORM_RELEASE_CONFIG, SECTION_PATHS, type PlatformSection } from "../../platformReleasePolicy";
import { COURSE_CATALOG_PATH, DASHBOARD_PATH } from "../../utils/courseRouting";
import type { LyciumAccountAuth, RouteInfo } from "../../courseTypes";

type TopBarProps = {
  onOpenCatalog?: () => void;
  onOpenSettings?: (event: MouseEvent<HTMLAnchorElement>) => void;
  currentPage?: RouteInfo["kind"];
  auth?: LyciumAccountAuth;
};

export default function TopBar({ onOpenCatalog, onOpenSettings, currentPage, auth }: TopBarProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("standalone") === "1") {
      setIsStandalone(true);
    }
  }, []);

  if (isStandalone) return null;
  const context = { authenticated: Boolean(auth?.session), operator: false };
  const icons = { tools: Wrench, courses: Library, library: BookOpen, practice: NotebookPen, assessments: ClipboardCheck, dashboard: LayoutDashboard };
  const active: Record<PlatformSection, boolean> = {
    tools: currentPage === "tools", courses: currentPage === "home" || currentPage === "directory",
    library: currentPage === "library", practice: currentPage === "practice",
    assessments: currentPage === "assessments", dashboard: currentPage === "learning",
  };
  const sections = navigationSections(PLATFORM_RELEASE_CONFIG, context)
    .filter(id => isReleaseVisible(id, undefined, undefined, context));
  const omitNavigation = PLATFORM_RELEASE_CONFIG.omitSingleNavigation && sections.length <= 1;
  const navigation = sections.filter(id => id !== "dashboard").map(id => ({
    id, label: PLATFORM_RELEASE_CONFIG.sections[id].label, ariaLabel: PLATFORM_RELEASE_CONFIG.sections[id].label,
    href: SECTION_PATHS[id], active: active[id], icon: icons[id],
  }));
  const openCatalog = (event: MouseEvent<HTMLAnchorElement>) => {
    if (onOpenCatalog && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      onOpenCatalog();
    }
  };

  return (
    <>
      <header className="top-bar">
        <a className="skip-link" href="#main-content">Skip to content</a>
        <div className="top-bar-inner">
          {!omitNavigation && sections.length > 0 && <button className="top-bar-tool top-bar-menu" type="button" aria-label="Open navigation" aria-expanded={isMenuOpen} aria-haspopup="dialog" onClick={() => setIsMenuOpen(true)} title="Navigation">
            <Menu size={22} aria-hidden="true" />
          </button>}
          <Link className="top-bar-title" href={landingPath(PLATFORM_RELEASE_CONFIG, context)} aria-label="Lycium home" aria-current={currentPage === "landing" ? "page" : undefined}>
            <span className="top-bar-title-full" aria-hidden="true">LYCIUM</span>
            <span className="top-bar-title-compact" aria-hidden="true">L</span>
          </Link>
          {!omitNavigation && navigation.length > 0 && <nav className="top-bar-navigation" aria-label="Primary navigation">
            {navigation.map((item) => (
              <Link key={item.href} href={item.href} className="top-bar-nav-link" aria-label={item.ariaLabel} aria-current={item.active ? "page" : undefined} onClick={item.href === COURSE_CATALOG_PATH ? openCatalog : undefined}>
                {item.label}
              </Link>
            ))}
          </nav>}
          <div className="top-bar-actions">
            <SiteSearch />
            {sections.includes("dashboard") && <Link href={DASHBOARD_PATH} className="top-bar-dashboard top-bar-nav-link" aria-current={currentPage === "learning" ? "page" : undefined}>{PLATFORM_RELEASE_CONFIG.sections.dashboard.label}</Link>}
            {(auth?.session?.email || currentPage === "tools") && <QuickToolsLauncher className="top-bar-tool" />}
            {auth && !auth.restoring && <SiteOptions onOpenSettings={onOpenSettings} auth={auth} />}
          </div>
        </div>
      </header>
      {!omitNavigation && sections.length > 0 && <Modal isOpen={isMenuOpen} title="Navigation" labelledById="site-navigation-title" className="site-navigation-dialog" size="sm" onClose={() => setIsMenuOpen(false)}>
        <nav aria-label="Primary navigation" className="site-mobile-navigation">
          {navigation.map((item) => (
            <Link key={item.href} href={item.href} aria-label={item.ariaLabel} aria-current={item.active ? "page" : undefined} onClick={(event) => {
              setIsMenuOpen(false);
              if (item.href === COURSE_CATALOG_PATH) openCatalog(event);
            }}><item.icon size={20} aria-hidden="true" />{item.label}</Link>
          ))}
          {sections.includes("dashboard") && <Link href={DASHBOARD_PATH} aria-current={currentPage === "learning" ? "page" : undefined} onClick={() => setIsMenuOpen(false)}><LayoutDashboard size={20} aria-hidden="true" />{PLATFORM_RELEASE_CONFIG.sections.dashboard.label}</Link>}
        </nav>
      </Modal>}
    </>
  );
}
