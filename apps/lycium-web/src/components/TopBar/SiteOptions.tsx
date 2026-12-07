import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { Ellipsis, LogIn, Settings, SquarePen, UserRound } from "lucide-react";
import Link from "next/link";
import { SETTINGS_PATH, STUDIO_PATH } from "../../utils/courseRouting";
import LoginDialog from "../Account/LoginDialog";
import type { LyciumAccountAuth } from "../../courseTypes";
import { REQUEST_ACCOUNT_OPEN_EVENT } from "../../utils/accountEvents";

export default function SiteOptions({ onOpenSettings, auth }: {
  onOpenSettings?: (event: MouseEvent<HTMLAnchorElement>) => void;
  auth?: LyciumAccountAuth;
}) {
  const id = useId();
  const popover = useRef<HTMLElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  useEffect(() => {
    const openAccount = () => setIsAccountOpen(true);
    window.addEventListener(REQUEST_ACCOUNT_OPEN_EVENT, openAccount);
    if (new URLSearchParams(window.location.search).get("type") === "recovery") setIsAccountOpen(true);
    return () => window.removeEventListener(REQUEST_ACCOUNT_OPEN_EVENT, openAccount);
  }, []);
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
