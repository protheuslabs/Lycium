import LyciumClientShell from "../LyciumClientShell";
import LibrarySectionNavigation from "../../components/Library/LibrarySectionNavigation";

export const metadata = { title: "Library | Lycium" };

export default function LibraryPage() {
  return (
    <div className="library-navigation-shell">
      <LibrarySectionNavigation />
      <div className="library-navigation-app">
        <LyciumClientShell initialPath="/library" />
      </div>
    </div>
  );
}
