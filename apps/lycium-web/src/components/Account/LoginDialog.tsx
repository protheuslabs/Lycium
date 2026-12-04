import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, LogOut, Mail, UserRound } from "lucide-react";
import Modal from "../Modal/Modal";
import { MY_LEARNING_PATH } from "../../utils/courseRouting";
import type { SupabaseCourseSession } from "../../courseTypes";

type LoginDialogProps = {
  isOpen: boolean;
  onClose: () => void;
  session: SupabaseCourseSession | null;
  busy: boolean;
  restoring: boolean;
  message: string;
  sendSignInLink: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
};

export default function LoginDialog({ isOpen, onClose, session, busy, restoring, message, sendSignInLink, signOut }: LoginDialogProps) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { if (!isOpen) setError(""); }, [isOpen]);
  return (
    <Modal
      isOpen={isOpen}
      title={session ? "Lycium account" : "Log in"}
      labelledById="login-title"
      describedById="login-description"
      size="sm"
      onClose={onClose}
    >
      {restoring ? <p id="login-description" role="status">Checking your session…</p> : session ? <>
        <p id="login-description"><UserRound size={18}/> Signed in as <strong>{session.email}</strong></p>
        <button type="button" className="learner-primary-link" onClick={() => { void signOut(); onClose(); }}><LogOut size={17}/> Sign out</button>
      </> : <>
        <p id="login-description" className="login-availability">Enter your email to sign in or create a Lycium account. Public courses and tools remain available without an account.</p>
        <form onSubmit={event => { event.preventDefault(); setError(""); void sendSignInLink(email).catch(cause => setError(cause instanceof Error ? cause.message : "Unable to send the sign-in link.")); }}>
          <label htmlFor="account-email">Email address</label>
          <input id="account-email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} />
          <button type="submit" disabled={busy}>{busy ? "Sending link…" : <><Mail size={17}/> Email me a sign-in link</>}</button>
        </form>
        {(error || message) && <p role="status">{error || message}</p>}
        <Link href={MY_LEARNING_PATH} className="learner-primary-link" onClick={onClose}>Continue without an account<ArrowRight size={17} aria-hidden="true" /></Link>
      </>}
    </Modal>
  );
}
