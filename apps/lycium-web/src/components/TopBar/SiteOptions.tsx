import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { LogIn, LogOut, Settings, SquarePen, UserRound } from "lucide-react";
import Link from "next/link";
import { DASHBOARD_PATH, SETTINGS_PATH, STUDIO_PATH } from "../../utils/courseRouting";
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
  const email = auth?.session?.email ?? "";
  const initials = email ? email.slice(0, 1).toUpperCase() : "";
  const close = () => popover.current?.hidePopover();
  return (
    <>
      {email ? <button className="top-bar-profile" type="button" popoverTarget={id} aria-label={`Account menu for ${email}`} title="Account menu" aria-expanded={isOpen} onKeyDown={(event) => {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          popover.current?.showPopover();
          popover.current?.querySelector("a")?.focus();
        }
      }}><span aria-hidden="true">{initials}</span></button> : <button className="top-bar-sign-in" type="button" onClick={() => setIsAccountOpen(true)}><LogIn size={17} aria-hidden="true"/>Sign in</button>}
      {email &&
      <nav ref={popover} id={id} popover="auto" className="site-options-popover" aria-label="Site options" onToggle={(event) => setIsOpen(event.newState === "open")}>
        <div className="site-options-identity"><span className="top-bar-profile" aria-hidden="true">{initials}</span><span><strong>{email.split("@")[0]}</strong><small>{email}</small></span></div>
        <button type="button" onClick={() => { close(); setIsAccountOpen(true); }}><UserRound size={18} aria-hidden="true"/>My account</button>
        <Link href={DASHBOARD_PATH} onClick={close}>Dashboard</Link>
        <Link href={STUDIO_PATH} onClick={close}><SquarePen size={18} aria-hidden="true" />Creator Studio</Link>
        <Link href={SETTINGS_PATH} aria-label="Settings" onClick={(event) => {
          popover.current?.hidePopover();
          onOpenSettings?.(event);
        }}><Settings size={18} aria-hidden="true" />Settings</Link>
        <button type="button" onClick={() => { close(); void auth?.signOut(); }}><LogOut size={18} aria-hidden="true"/>Sign out</button>
      </nav>
      }
      {auth && <LoginDialog isOpen={isAccountOpen} onClose={() => setIsAccountOpen(false)} {...auth}/>}
    </>
  );
}
