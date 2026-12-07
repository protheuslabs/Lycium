import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseCourseSession } from "../courseTypes";

export type { SupabaseCourseSession } from "../courseTypes";

const storageKey = "lycium-course-author-session-v1";
const verifierKey = "lycium-course-auth-pkce-verifier-v1";
const sessionChangedEvent = "lycium:supabase-course-session-changed";
const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") ?? "";
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

type AuthTokens = { access_token: string; refresh_token: string; expires_in?: number; user?: { id: string; email?: string } };
type RefreshResult = { ok: true; tokens: AuthTokens } | { ok: false; status: number };
let inFlightRefresh: { token: string; promise: Promise<RefreshResult> } | null = null;

function readStoredSession(): SupabaseCourseSession | null {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) ?? "null") as SupabaseCourseSession | null;
    return value?.accessToken && value.refreshToken && value.userId && Number.isFinite(value.expiresAt) ? value : null;
  } catch { return null; }
}

function saveSession(value: SupabaseCourseSession | null) {
  try {
    if (value) localStorage.setItem(storageKey, JSON.stringify(value));
    else localStorage.removeItem(storageKey);
  } catch { /* Browser storage can be disabled; the in-memory session still works. */ }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(sessionChangedEvent));
}

async function fetchUser(accessToken: string): Promise<{ id: string; email?: string }> {
  const response = await fetch(`${projectUrl}/auth/v1/user`, { headers: { apikey: publishableKey, Authorization: `Bearer ${accessToken}` } });
  if (!response.ok) throw new Error("The sign-in link is invalid or expired.");
  return response.json();
}

async function responseError(response: Response, fallback: string) {
  const failure = await response.json().catch(() => ({})) as { error_code?: string; error?: string; msg?: string; message?: string; error_description?: string };
  if (response.status === 429 || failure.error_code === "over_email_send_rate_limit") return "Too many requests were made. Wait a while and try again.";
  return failure.msg ?? failure.message ?? failure.error_description ?? failure.error ?? fallback;
}

function refreshAuthTokens(refreshToken: string): Promise<RefreshResult> {
  if (inFlightRefresh?.token === refreshToken) return inFlightRefresh.promise;
  const promise = (async (): Promise<RefreshResult> => {
    const response = await fetch(`${projectUrl}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST", headers: { apikey: publishableKey, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!response.ok) return { ok: false, status: response.status };
    return { ok: true, tokens: await response.json() as AuthTokens };
  })();
  inFlightRefresh = { token: refreshToken, promise };
  void promise.then(() => { if (inFlightRefresh?.promise === promise) inFlightRefresh = null; }, () => { if (inFlightRefresh?.promise === promise) inFlightRefresh = null; });
  return promise;
}

async function createPkcePair() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const verifier = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const challenge = btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  localStorage.setItem(verifierKey, verifier);
  return { verifier, challenge };
}

function callbackRedirect() {
  // Keep the current deployed base path (for example /Lycium) and return to
  // the page the learner was using. Supabase validates this against its allowlist.
  return `${window.location.origin}${window.location.pathname}${window.location.search}`;
}

function sessionFromTokens(tokens: AuthTokens, user: { id: string; email?: string }): SupabaseCourseSession {
  return {
    userId: user.id,
    email: user.email ?? "",
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiresAt: Date.now() + Number(tokens.expires_in ?? 3600) * 1000,
  };
}

export function useSupabaseCourseAuth() {
  const [session, setSession] = useState<SupabaseCourseSession | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const [recoveryPending, setRecoveryPending] = useState(false);
  const refreshingSession = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const syncSession = () => setSession(readStoredSession());
    const onStorage = (event: StorageEvent) => { if (event.key === storageKey) syncSession(); };
    window.addEventListener(sessionChangedEvent, syncSession);
    window.addEventListener("storage", onStorage);
    const restore = async () => {
      if (!projectUrl || !publishableKey) return;
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const accessToken = hash.get("access_token");
      const refreshToken = hash.get("refresh_token");
      const callbackUrl = new URL(window.location.href);
      const authCode = callbackUrl.searchParams.get("code");
      const recovery = callbackUrl.searchParams.get("type") === "recovery" || hash.get("type") === "recovery";
      const callbackError = hash.get("error") || callbackUrl.searchParams.get("error");
      if (recovery && !cancelled) setRecoveryPending(true);
      if (callbackError) {
        setRecoveryPending(false);
        for (const name of ["error", "error_code", "error_description"]) callbackUrl.searchParams.delete(name);
        if (hash.has("error")) callbackUrl.hash = "";
        window.history.replaceState(window.history.state, "", callbackUrl);
        if (!cancelled) setMessage("The sign-in or recovery link is invalid or expired. Request a new link.");
      }
      if (authCode) {
        const verifier = localStorage.getItem(verifierKey);
        try {
          if (!verifier) throw new Error("This sign-in link was opened in a different browser. Request a new link and open it here.");
          const response = await fetch(`${projectUrl}/auth/v1/token?grant_type=pkce`, {
            method: "POST", headers: { apikey: publishableKey, "Content-Type": "application/json" },
            body: JSON.stringify({ auth_code: authCode, code_verifier: verifier }),
          });
          if (!response.ok) throw new Error("The sign-in or recovery link is invalid or expired.");
          const tokens = await response.json() as AuthTokens;
          const user = tokens.user ?? await fetchUser(tokens.access_token);
          const restored = sessionFromTokens(tokens, user);
          saveSession(restored);
          localStorage.removeItem(verifierKey);
          if (!cancelled) setSession(restored);
        } catch (error) {
          localStorage.removeItem(verifierKey);
          if (!cancelled) setRecoveryPending(false);
          if (!cancelled) setMessage(error instanceof Error ? error.message : "Unable to complete sign-in.");
        } finally {
          callbackUrl.searchParams.delete("code");
          window.history.replaceState(window.history.state, "", `${callbackUrl.pathname}${callbackUrl.search}${callbackUrl.hash}`);
        }
        return;
      }
      if (accessToken && refreshToken) {
        try {
          const user = await fetchUser(accessToken);
          const restored = sessionFromTokens({ access_token: accessToken, refresh_token: refreshToken, expires_in: Number(hash.get("expires_in") ?? 3600) }, user);
          saveSession(restored);
          if (!cancelled) setSession(restored);
        } catch (error) {
          saveSession(null);
          if (!cancelled) setMessage(error instanceof Error ? error.message : "Unable to restore sign-in.");
        } finally {
          window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}`);
        }
        return;
      }
      let stored = readStoredSession();
      if (!stored) return;
      if (stored.expiresAt < Date.now() + 60_000) {
        const result = await refreshAuthTokens(stored.refreshToken);
        if (!result.ok) {
          if (result.status < 500 && result.status !== 429) saveSession(null);
          throw new Error(result.status < 500 && result.status !== 429
            ? "Your session expired. Sign in again to continue."
            : "Could not restore your session. Refresh to try again.");
        }
        const refreshed = result.tokens;
        const user = refreshed.user ?? await fetchUser(refreshed.access_token);
        stored = sessionFromTokens(refreshed, user);
        saveSession(stored);
      }
      if (!cancelled) setSession(stored);
    };
    void restore().catch(error => { if (!cancelled) setMessage(error instanceof Error ? error.message : "Unable to restore sign-in."); }).finally(() => { if (!cancelled) setRestoring(false); });
    return () => { cancelled = true; window.removeEventListener(sessionChangedEvent, syncSession); window.removeEventListener("storage", onStorage); };
  }, []);

  useEffect(() => {
    if (!session || !projectUrl || !publishableKey) return;
    let cancelled = false;
    const refresh = async () => {
      if (refreshingSession.current) return;
      const latest = readStoredSession();
      if (!latest || latest.refreshToken !== session.refreshToken) return;
      refreshingSession.current = true;
      try {
        const result = await refreshAuthTokens(latest.refreshToken);
        if (!result.ok) {
          if (result.status < 500 && result.status !== 429) {
            saveSession(null);
            if (!cancelled) { setSession(null); setMessage("Your session expired. Sign in again to continue."); }
          } else if (!cancelled) setMessage("Could not renew your session. Lycium will retry when you return to this tab.");
          return;
        }
        const tokens = result.tokens;
        const user = tokens.user ?? await fetchUser(tokens.access_token);
        const renewed = sessionFromTokens(tokens, user);
        saveSession(renewed);
        if (!cancelled) { setSession(renewed); setMessage(""); }
      } catch {
        if (!cancelled) setMessage("Could not renew your session. Lycium will retry when you return to this tab.");
      } finally { refreshingSession.current = false; }
    };
    const timer = window.setTimeout(refresh, Math.max(0, session.expiresAt - Date.now() - 60_000));
    const refreshIfNeeded = () => { if (session.expiresAt <= Date.now() + 60_000) void refresh(); };
    const onVisibilityChange = () => { if (document.visibilityState === "visible") refreshIfNeeded(); };
    window.addEventListener("focus", refreshIfNeeded);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => { cancelled = true; window.clearTimeout(timer); window.removeEventListener("focus", refreshIfNeeded); document.removeEventListener("visibilitychange", onVisibilityChange); };
  }, [session]);

  const withBusy = useCallback(async (action: () => Promise<void>) => {
    if (!projectUrl || !publishableKey) throw new Error("Account sign-in is not configured for this deployment.");
    setBusy(true); setMessage("");
    try { await action(); }
    catch (error) { const message = error instanceof Error ? error.message : "The authentication request failed."; setMessage(message); throw error; }
    finally { setBusy(false); }
  }, []);

  const sendSignInLink = useCallback(async (email: string) => withBusy(async () => {
    const { challenge } = await createPkcePair();
    const url = new URL(`${projectUrl}/auth/v1/otp`);
    url.searchParams.set("redirect_to", callbackRedirect());
    const response = await fetch(url, { method: "POST", headers: { apikey: publishableKey, "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim(), create_user: true, code_challenge: challenge, code_challenge_method: "s256" }) });
    if (!response.ok) { localStorage.removeItem(verifierKey); throw new Error(await responseError(response, "Supabase could not send a sign-in link. Check the email and Auth configuration.")); }
    setMessage("Sign-in link sent. Open it in this browser to sign in.");
  }), [withBusy]);

  const signInWithPassword = useCallback(async (email: string, password: string) => withBusy(async () => {
    const response = await fetch(`${projectUrl}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: publishableKey, "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim(), password }) });
    if (!response.ok) throw new Error(await responseError(response, "Email or password was not accepted."));
    const tokens = await response.json() as AuthTokens;
    const user = tokens.user ?? await fetchUser(tokens.access_token);
    const next = sessionFromTokens(tokens, user);
    saveSession(next); setSession(next); setRecoveryPending(false); setMessage("Signed in.");
  }), [withBusy]);

  const signUpWithPassword = useCallback(async (email: string, password: string) => withBusy(async () => {
    const { challenge } = await createPkcePair();
    const url = new URL(`${projectUrl}/auth/v1/signup`);
    url.searchParams.set("redirect_to", callbackRedirect());
    const response = await fetch(url, { method: "POST", headers: { apikey: publishableKey, "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim(), password, code_challenge: challenge, code_challenge_method: "s256" }) });
    if (!response.ok) { localStorage.removeItem(verifierKey); throw new Error(await responseError(response, "Lycium could not create this account.")); }
    const payload = await response.json() as AuthTokens;
    if (payload.access_token && payload.refresh_token) {
      const user = payload.user ?? await fetchUser(payload.access_token);
      const next = sessionFromTokens(payload, user);
      saveSession(next); setSession(next); setMessage("Account created and signed in.");
    } else setMessage("Account created. Check your email to verify your address, then return here to sign in.");
  }), [withBusy]);

  const requestPasswordReset = useCallback(async (email: string) => withBusy(async () => {
    const { challenge } = await createPkcePair();
    const url = new URL(`${projectUrl}/auth/v1/recover`);
    url.searchParams.set("redirect_to", callbackRedirect());
    const response = await fetch(url, { method: "POST", headers: { apikey: publishableKey, "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim(), code_challenge: challenge, code_challenge_method: "s256" }) });
    if (!response.ok) { localStorage.removeItem(verifierKey); throw new Error(await responseError(response, "Supabase could not send a password reset email.")); }
    setMessage("If an account uses that address, a password reset link is on its way.");
  }), [withBusy]);

  const updatePassword = useCallback(async (password: string) => withBusy(async () => {
    if (!session) throw new Error("Sign in again before changing your password.");
    const response = await fetch(`${projectUrl}/auth/v1/user`, { method: "PUT", headers: { apikey: publishableKey, Authorization: `Bearer ${session.accessToken}`, "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
    if (!response.ok) throw new Error(await responseError(response, "Supabase could not update the password."));
    setRecoveryPending(false); setMessage("Password updated.");
    const url = new URL(window.location.href);
    url.searchParams.delete("type");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }), [session, withBusy]);

  const signInWithGoogle = useCallback(async () => withBusy(async () => {
    const { challenge } = await createPkcePair();
    const url = new URL(`${projectUrl}/auth/v1/authorize`);
    url.searchParams.set("provider", "google");
    url.searchParams.set("redirect_to", callbackRedirect());
    url.searchParams.set("code_challenge", challenge);
    url.searchParams.set("code_challenge_method", "s256");
    window.location.assign(url.toString());
  }), [withBusy]);

  const signOut = useCallback(async () => {
    if (session) await fetch(`${projectUrl}/auth/v1/logout`, { method: "POST", headers: { apikey: publishableKey, Authorization: `Bearer ${session.accessToken}` } }).catch(() => undefined);
    saveSession(null);
    try { localStorage.removeItem(verifierKey); } catch { /* Optional. */ }
    setSession(null); setRecoveryPending(false); setMessage("Signed out.");
  }, [session]);

  return { session, message, busy, restoring, recoveryPending, sendSignInLink, signInWithPassword, signUpWithPassword, requestPasswordReset, updatePassword, signInWithGoogle, signOut };
}

export type { LyciumAccountAuth } from "../courseTypes";
