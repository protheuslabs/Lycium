import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, LogOut, Mail, ShieldCheck, UserRound } from "lucide-react";
import Modal from "../Modal/Modal";
import { MY_LEARNING_PATH } from "../../utils/courseRouting";
import type { LyciumAccountAuth } from "../../courseTypes";

type LoginDialogProps = LyciumAccountAuth & { isOpen: boolean; onClose: () => void };
type AuthMode = "signin" | "signup" | "recover" | "recovery" | "magic";

export default function LoginDialog({ isOpen, onClose, session, busy, restoring, message, recoveryPending, sendSignInLink, signInWithPassword, signUpWithPassword, requestPasswordReset, updatePassword, signInWithGoogle, signOut }: LoginDialogProps) {
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visiblePassword, setVisiblePassword] = useState(false);
  const [error, setError] = useState("");
  const [localMessage, setLocalMessage] = useState("");

  useEffect(() => {
    if (!isOpen) { setError(""); setLocalMessage(""); return; }
    if (recoveryPending) setMode("recovery");
  }, [isOpen, recoveryPending]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setLocalMessage("");
    try {
      if (mode === "signin") await signInWithPassword(email, password);
      else if (mode === "signup") {
        if (password.length < 8) throw new Error("Use a password with at least 8 characters.");
        if (password !== confirmation) throw new Error("The passwords do not match.");
        await signUpWithPassword(email, password);
      } else if (mode === "recover") await requestPasswordReset(email);
      else if (mode === "recovery") {
        if (password.length < 8) throw new Error("Use a password with at least 8 characters.");
        if (password !== confirmation) throw new Error("The passwords do not match.");
        await updatePassword(password);
        setLocalMessage("Your password is updated. You can continue to your account.");
      } else await sendSignInLink(email);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The authentication request failed."); }
  }

  const heading = session ? mode === "recovery" ? "Choose a new password" : "Lycium account" : mode === "signup" ? "Create your account" : mode === "recover" ? "Reset your password" : mode === "recovery" ? "Choose a new password" : mode === "magic" ? "Email sign-in link" : "Sign in to Lycium";
  const status = error || localMessage || message;
  return <Modal isOpen={isOpen} title={heading} labelledById="login-title" describedById="login-description" size="sm" onClose={onClose}>
    {restoring ? <p id="login-description" role="status">Checking your session…</p> : session ? <div className="account-auth-profile">
      <p id="login-description" className="account-auth-identity"><UserRound size={19} aria-hidden="true"/><span>Signed in as<strong>{session.email}</strong></span></p>
      <Link href={MY_LEARNING_PATH} className="account-auth-secondary" onClick={onClose}>My learning<ArrowRight size={16} aria-hidden="true"/></Link>
      {mode === "recovery" && <form className="account-auth-form" onSubmit={submit}>
        <PasswordField id="account-new-password" label="New password" value={password} onChange={setPassword} visible={visiblePassword} onToggle={() => setVisiblePassword(v => !v)} autoComplete="new-password" />
        <PasswordField id="account-confirm-password" label="Confirm new password" value={confirmation} onChange={setConfirmation} visible={visiblePassword} onToggle={() => setVisiblePassword(v => !v)} autoComplete="new-password" />
        <button type="submit" className="account-auth-primary" disabled={busy}>{busy ? "Updating…" : "Update password"}</button>
      </form>}
      {status && <p className="account-auth-status" role="status">{status}</p>}
      <button type="button" className="account-auth-secondary" onClick={() => { void signOut(); onClose(); }}><LogOut size={16} aria-hidden="true"/>Sign out</button>
    </div> : <>
      <p id="login-description" className="login-availability">Use your Lycium account to save your learning. Public courses, the Library, and tools remain available without signing in.</p>
      <div className="account-auth-mode" role="tablist" aria-label="Account access">
        <button type="button" role="tab" aria-selected={mode === "signin"} onClick={() => { setMode("signin"); setError(""); }}>Sign in</button>
        <button type="button" role="tab" aria-selected={mode === "signup"} onClick={() => { setMode("signup"); setError(""); }}>Create account</button>
      </div>
      {mode === "recovery" ? <form className="account-auth-form" onSubmit={submit}>
        <p className="account-auth-hint"><ShieldCheck size={17} aria-hidden="true"/>Choose a new password for your account.</p>
        <PasswordField id="account-new-password" label="New password" value={password} onChange={setPassword} visible={visiblePassword} onToggle={() => setVisiblePassword(v => !v)} autoComplete="new-password" />
        <PasswordField id="account-confirm-password" label="Confirm new password" value={confirmation} onChange={setConfirmation} visible={visiblePassword} onToggle={() => setVisiblePassword(v => !v)} autoComplete="new-password" />
        <button type="submit" className="account-auth-primary" disabled={busy}>{busy ? "Updating…" : "Update password"}</button>
      </form> : <form className="account-auth-form" onSubmit={submit}>
        <label htmlFor="account-email">Email address</label>
        <input id="account-email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} />
        {mode !== "recover" && mode !== "magic" && <PasswordField id="account-password" label={mode === "signup" ? "Password (8 characters minimum)" : "Password"} value={password} onChange={setPassword} visible={visiblePassword} onToggle={() => setVisiblePassword(v => !v)} autoComplete={mode === "signup" ? "new-password" : "current-password"} />}
        {mode === "signup" && <PasswordField id="account-confirm-password" label="Confirm password" value={confirmation} onChange={setConfirmation} visible={visiblePassword} onToggle={() => setVisiblePassword(v => !v)} autoComplete="new-password" />}
        <button type="submit" className="account-auth-primary" disabled={busy}>{busy ? "Please wait…" : mode === "recover" ? <><Mail size={17}/>Send reset link</> : mode === "signup" ? "Create account" : mode === "magic" ? <><Mail size={17}/>Email sign-in link</> : "Sign in"}</button>
        {mode === "signin" && <button type="button" className="account-auth-text-button" onClick={() => { setMode("recover"); setError(""); }}>Forgot password?</button>}
        {mode === "recover" && <button type="button" className="account-auth-text-button" onClick={() => { setMode("signin"); setError(""); }}>Back to sign in</button>}
      </form>}
      {mode === "magic" && <button type="button" className="account-auth-text-button" onClick={() => setMode("signin")}>Use password instead</button>}
      {mode !== "recovery" && mode !== "recover" && mode !== "magic" && <>
        <div className="account-auth-divider"><span>or</span></div>
        <button type="button" className="account-auth-google" onClick={() => { setError(""); void signInWithGoogle().catch(cause => setError(cause instanceof Error ? cause.message : "Google sign-in is unavailable.")); }} disabled={busy}>Continue with Google</button>
        <button type="button" className="account-auth-text-button account-auth-magic" onClick={() => { setMode("magic"); setError(""); }}>Email me a sign-in link</button>
      </>}
      {status && <p className="account-auth-status" role="status">{status}</p>}
      <Link href={MY_LEARNING_PATH} className="account-auth-guest" onClick={onClose}>Continue without an account<ArrowRight size={16} aria-hidden="true"/></Link>
    </>}
  </Modal>;
}

function PasswordField({ id, label, value, onChange, visible, onToggle, autoComplete }: { id: string; label: string; value: string; onChange: (value: string) => void; visible: boolean; onToggle: () => void; autoComplete: string }) {
  return <div className="account-auth-password"><label htmlFor={id}>{label}</label><div className="account-auth-password-control"><input id={id} type={visible ? "text" : "password"} autoComplete={autoComplete} required value={value} onChange={event => onChange(event.target.value)} /><button type="button" onClick={onToggle} aria-label={visible ? "Hide password" : "Show password"}>{visible ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></div>;
}
