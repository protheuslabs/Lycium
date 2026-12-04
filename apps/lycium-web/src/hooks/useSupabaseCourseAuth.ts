import { useCallback, useEffect, useState } from "react";
import type { SupabaseCourseSession } from "../courseTypes";

export type { SupabaseCourseSession } from "../courseTypes";

const storageKey = "lycium-course-author-session-v1";
const verifierKey = "lycium-course-auth-pkce-verifier-v1";
const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") ?? "";
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

function readStoredSession(): SupabaseCourseSession | null {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) ?? "null") as SupabaseCourseSession | null;
    return value?.accessToken && value.userId ? value : null;
  } catch { return null; }
}

function saveSession(value: SupabaseCourseSession | null) {
  if (value) localStorage.setItem(storageKey, JSON.stringify(value));
  else localStorage.removeItem(storageKey);
}

async function fetchUser(accessToken: string): Promise<{ id: string; email?: string }> {
  const response = await fetch(`${projectUrl}/auth/v1/user`, { headers: { apikey: publishableKey, Authorization: `Bearer ${accessToken}` } });
  if (!response.ok) throw new Error("The sign-in link is invalid or expired.");
  return response.json();
}

export function useSupabaseCourseAuth() {
  const [session, setSession] = useState<SupabaseCourseSession | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const restore = async () => {
      if (!projectUrl || !publishableKey) return;
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const accessToken = hash.get("access_token");
      const refreshToken = hash.get("refresh_token");
      const callbackUrl = new URL(window.location.href);
      const authCode = callbackUrl.searchParams.get("code");
      const callbackError = hash.get("error") || callbackUrl.searchParams.get("error");
      if (callbackError) {
        for (const name of ["error", "error_code", "error_description"]) callbackUrl.searchParams.delete(name);
        if (hash.has("error")) callbackUrl.hash = "";
        window.history.replaceState(window.history.state, "", callbackUrl);
        if (!cancelled) setMessage("The sign-in link is invalid or expired. Request a new link.");
      }
      if (authCode) {
        const verifier = localStorage.getItem(verifierKey);
        try {
          if (!verifier) throw new Error("Open the sign-in link in the browser that requested it, or request a new link.");
          const response = await fetch(`${projectUrl}/auth/v1/token?grant_type=pkce`, {
            method: "POST", headers: { apikey: publishableKey, "Content-Type": "application/json" },
            body: JSON.stringify({ auth_code: authCode, code_verifier: verifier }),
          });
          if (!response.ok) throw new Error("The sign-in link is invalid or expired.");
          const tokens = await response.json();
          const user = tokens.user ?? await fetchUser(tokens.access_token);
          const restored = { userId: user.id, email: user.email ?? "", accessToken: tokens.access_token, refreshToken: tokens.refresh_token, expiresAt: Date.now() + Number(tokens.expires_in ?? 3600) * 1000 };
          saveSession(restored);
          localStorage.removeItem(verifierKey);
          if (!cancelled) setSession(restored);
        } catch (error) {
          localStorage.removeItem(verifierKey);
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
          const restored = { userId: user.id, email: user.email ?? "", accessToken, refreshToken, expiresAt: Date.now() + Number(hash.get("expires_in") ?? 3600) * 1000 };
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
        const response = await fetch(`${projectUrl}/auth/v1/token?grant_type=refresh_token`, {
          method: "POST", headers: { apikey: publishableKey, "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: stored.refreshToken }),
        });
        if (!response.ok) {
          if (response.status < 500 && response.status !== 429) saveSession(null);
          throw new Error(response.status < 500 && response.status !== 429
            ? "Your session expired. Request a new sign-in link."
            : "Could not restore your session. Refresh to try again.");
        }
        const refreshed = await response.json();
        stored = { userId: refreshed.user.id, email: refreshed.user.email ?? "", accessToken: refreshed.access_token, refreshToken: refreshed.refresh_token, expiresAt: Date.now() + refreshed.expires_in * 1000 };
        saveSession(stored);
      }
      if (!cancelled) setSession(stored);
    };
    void restore().catch(error => { if (!cancelled) setMessage(error instanceof Error ? error.message : "Unable to restore sign-in."); }).finally(() => { if (!cancelled) setRestoring(false); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!session || !projectUrl || !publishableKey) return;
    let cancelled = false;
    let refreshing = false;
    const refresh = async () => {
      if (refreshing) return;
      const latest = readStoredSession();
      if (!latest || latest.refreshToken !== session.refreshToken) return;
      refreshing = true;
      try {
        const response = await fetch(`${projectUrl}/auth/v1/token?grant_type=refresh_token`, {
          method: "POST",
          headers: { apikey: publishableKey, "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: latest.refreshToken }),
        });
        if (!response.ok) {
          if (response.status < 500 && response.status !== 429) {
            saveSession(null);
            if (!cancelled) {
              setSession(null);
              setMessage("Your session expired. Request a new sign-in link.");
            }
          } else if (!cancelled) {
            setMessage("Could not renew your session. Lycium will retry when you return to this tab.");
          }
          return;
        }
        const refreshed = await response.json();
        const renewed: SupabaseCourseSession = {
          userId: refreshed.user.id,
          email: refreshed.user.email ?? latest.email,
          accessToken: refreshed.access_token,
          refreshToken: refreshed.refresh_token,
          expiresAt: Date.now() + Number(refreshed.expires_in ?? 3600) * 1000,
        };
        saveSession(renewed);
        if (!cancelled) {
          setSession(renewed);
          setMessage("");
        }
      } catch {
        if (!cancelled) setMessage("Could not renew your session. Lycium will retry when you return to this tab.");
      } finally {
        refreshing = false;
      }
    };
    const timer = window.setTimeout(refresh, Math.max(0, session.expiresAt - Date.now() - 60_000));
    const refreshIfNeeded = () => {
      if (session.expiresAt <= Date.now() + 60_000) void refresh();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") refreshIfNeeded();
    };
    window.addEventListener("focus", refreshIfNeeded);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener("focus", refreshIfNeeded);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [session]);

  const sendSignInLink = useCallback(async (email: string) => {
    if (!projectUrl || !publishableKey) throw new Error("Hosted course storage is not configured.");
    setBusy(true); setMessage("");
    try {
      const random = crypto.getRandomValues(new Uint8Array(32));
      const verifier = Array.from(random, byte => byte.toString(16).padStart(2, "0")).join("");
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
      const challenge = btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
      localStorage.setItem(verifierKey, verifier);
      const redirect = `${window.location.origin}${window.location.pathname}${window.location.search}`;
      const response = await fetch(`${projectUrl}/auth/v1/otp?redirect_to=${encodeURIComponent(redirect)}`, {
        method: "POST", headers: { apikey: publishableKey, "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), create_user: true, code_challenge: challenge, code_challenge_method: "s256" }),
      });
      if (!response.ok) {
        localStorage.removeItem(verifierKey);
        const failure = await response.json().catch(() => ({})) as { error_code?: string; msg?: string; message?: string };
        if (response.status === 429 || failure.error_code === "over_email_send_rate_limit") {
          throw new Error("Too many sign-in links were requested. Wait a while before requesting another.");
        }
        throw new Error(failure.msg ?? failure.message ?? "Supabase could not send a sign-in link. Check the email and Auth configuration.");
      }
      setMessage("Sign-in link sent. Open it in this browser to sign in.");
    } finally { setBusy(false); }
  }, []);

  const signOut = useCallback(async () => {
    if (session) await fetch(`${projectUrl}/auth/v1/logout`, { method: "POST", headers: { apikey: publishableKey, Authorization: `Bearer ${session.accessToken}` } }).catch(() => undefined);
    saveSession(null); setSession(null); setMessage("Signed out.");
  }, [session]);

  return { session, message, busy, restoring, sendSignInLink, signOut };
}

export type { LyciumAccountAuth } from "../courseTypes";
