import { useCallback,type MouseEvent } from "react";
import { COURSE_CATALOG_PATH,SETTINGS_PATH,browserPathForRoute } from "./utils/courseRouting";
import { writeSettingsBackdropPath } from "./utils/settingsRouteState";

export function useSettingsRoute({
  currentPath, currentPathRef, pageBehindSettingsPath, setPageBehindSettingsPath, settingsReturnPathRef, router,
}: {
  currentPath: string;
  currentPathRef: { current: string };
  pageBehindSettingsPath: string;
  setPageBehindSettingsPath: (path: string) => void;
  settingsReturnPathRef: { current: string };
  router: { push: (path: string) => void; replace: (path: string) => void };
}) {
  const routeToSettings = useCallback(
    (event?: MouseEvent<HTMLAnchorElement>) => {
      event?.preventDefault();
      if (currentPath === SETTINGS_PATH) {
        currentPathRef.current = SETTINGS_PATH;
        return;
      }
      const returnPath = currentPath === SETTINGS_PATH ? pageBehindSettingsPath : currentPath;
      settingsReturnPathRef.current = returnPath;
      setPageBehindSettingsPath(returnPath);
      writeSettingsBackdropPath(returnPath);
      if (typeof window !== "undefined") {
        window.history.pushState(null, "", browserPathForRoute(SETTINGS_PATH));
      } else {
        router.push(SETTINGS_PATH);
      }
      currentPathRef.current = SETTINGS_PATH;
    },
    [currentPath, pageBehindSettingsPath, router],
  );

  const closeSettingsModal = useCallback(() => {
    const returnTo = pageBehindSettingsPath || settingsReturnPathRef.current;
    const targetPath = returnTo && returnTo !== SETTINGS_PATH ? returnTo : COURSE_CATALOG_PATH;
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", browserPathForRoute(targetPath));
    } else {
      router.replace(targetPath);
    }
    currentPathRef.current = targetPath;
    setPageBehindSettingsPath(targetPath);
  }, [pageBehindSettingsPath, router]);

  return { routeToSettings, closeSettingsModal };
}
