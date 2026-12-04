import { useId, useRef, useState, type MouseEvent } from "react";
import { Ellipsis, LogIn, Settings, SquarePen, UserRound } from "lucide-react";
import Link from "next/link";
import { SETTINGS_PATH, STUDIO_PATH } from "../../utils/courseRouting";
import LoginDialog from "../Account/LoginDialog";
import type { SupabaseCourseSession } from "../../courseTypes";

export default function SiteOptions({ onOpenSettings, auth }: {
  onOpenSettings?: (event: MouseEvent<HTMLAnchorElement>) => void;
  auth?: { session: SupabaseCourseSession | null; busy: boolean; message: string; sendSignInLink: (email: string) => Promise<void>; signOut: () => Promise<void> };
}) {
  const id = useId();
  const popover = useRef<HTMLElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  return (
    <>
      <button className="top-bar-tool" type="button" popoverTarget={id} aria-label="More options" title="More options" aria-expanded={isOpen} onKeyDown={(event) => {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          popover.current?.showPopover();
          popover.current?.querySelector("a")?.focus();
        }
      }}><Ellipsis size={22} aria-hidden="true" /></button>
      <nav ref={popover} id={id} popover="auto" className="site-options-popover" aria-label="Site options" onToggle={(event) => setIsOpen(event.newState === "open")}>
        {auth && <button type="button" onClick={() => { popover.current?.hidePopover(); setIsAccountOpen(true); }}>{auth.session ? <UserRound size={18} aria-hidden="true"/> : <LogIn size={18} aria-hidden="true"/>}{auth.session ? auth.session.email : "Sign in or create account"}</button>}
        <Link href={STUDIO_PATH} onClick={() => popover.current?.hidePopover()}><SquarePen size={18} aria-hidden="true" />Studio</Link>
        <Link href={SETTINGS_PATH} aria-label="Settings" onClick={(event) => {
          popover.current?.hidePopover();
          onOpenSettings?.(event);
        }}><Settings size={18} aria-hidden="true" />Settings</Link>
      </nav>
      {auth && <LoginDialog isOpen={isAccountOpen} onClose={() => setIsAccountOpen(false)} {...auth}/>}
    </>
  );
}
