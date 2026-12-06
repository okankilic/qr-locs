import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase, supabaseConfigured } from '../lib/supabase';
import { apiUrl } from '../lib/api';
import { authRedirectUrl, onAuthCallbackUrl } from '../native/deepLinks';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  loading: boolean;
  configured: boolean;
  /** Signed in through a password-reset link; the user must choose a new password first. */
  recoveryPending: boolean;
  /** Error from an email link (expired, already used, ...). */
  linkError: string | null;
  /** Confirmation from an email link (e.g. email change finished). */
  linkNotice: string | null;
  clearLinkMessages: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  /** Returns true when the project requires email confirmation (a link was sent). */
  signUp: (email: string, password: string, displayName: string) => Promise<boolean>;
  resendSignupLink: (email: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  completeRecovery: (newPassword: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  updateEmail: (email: string) => Promise<void>;
  updateDisplayName: (name: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Supabase returns { error } instead of throwing; normalize to exceptions. */
function check<T extends { error: { message: string } | null }>(result: T): T {
  if (result.error) throw new Error(result.error.message);
  return result;
}

/** accountDeleted: the server row is gone, so skip flushing and just clear local caches. */
type SignOutHook = (opts: { accountDeleted: boolean }) => Promise<void> | void;
const signOutHooks = new Set<SignOutHook>();

/** Lets data layers flush/clear before the session goes away. Returns an unsubscribe fn. */
export function onBeforeSignOut(hook: SignOutHook): () => void {
  signOutHooks.add(hook);
  return () => signOutHooks.delete(hook);
}

/** Query and fragment parameters of a callback URL, merged (Supabase may use either). */
function parseCallbackParams(url: string): URLSearchParams {
  const params = new URLSearchParams();
  const hashIndex = url.indexOf('#');
  const queryIndex = url.indexOf('?');
  if (queryIndex >= 0 && (hashIndex < 0 || queryIndex < hashIndex)) {
    new URLSearchParams(url.slice(queryIndex + 1, hashIndex >= 0 ? hashIndex : undefined)).forEach((v, k) =>
      params.set(k, v)
    );
  }
  if (hashIndex >= 0) new URLSearchParams(url.slice(hashIndex + 1)).forEach((v, k) => params.set(k, v));
  return params;
}

const OTHER_DEVICE_MESSAGE =
  "This link was opened on a different device or browser than the one that requested it. If you were confirming your email, it's confirmed: sign in with your password. Password-reset links must be opened on the device where you asked for them.";

const EMAIL_CHANGE_HALFWAY_MESSAGE =
  'First confirmation accepted. Open the link sent to your other email address to finish the change.';

/** Fixed wording for Supabase callback error codes; never echo text from the URL. */
function linkErrorMessage(code: string | null): string {
  switch (code) {
    case 'otp_expired':
    case 'flow_state_expired':
      return 'This link has expired or was already used. Request a new one.';
    case 'flow_state_not_found':
    case 'bad_code_verifier':
      return OTHER_DEVICE_MESSAGE;
    case 'access_denied':
      return 'This link is no longer valid. Request a new one.';
    default:
      return 'This link could not be used. Request a new one and try again.';
  }
}

/** Remove the one-time code from the address bar and history (web only; a no-op for deep links). */
function scrubBrowserUrl(url: string) {
  if (url === window.location.href && (window.location.hash || window.location.search)) {
    window.history.replaceState(null, '', window.location.pathname);
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(supabaseConfigured);
  const [recoveryPending, setRecoveryPending] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [linkNotice, setLinkNotice] = useState<string | null>(null);

  const handleAuthCallback = useCallback(async (url: string) => {
    const params = parseCallbackParams(url);
    const code = params.get('code');
    const hasError = params.has('error') || params.has('error_code');
    // Supabase's first email-change confirmation sends a `message`; only its presence is used.
    const hasMessage = params.has('message');
    if (!code && !hasError && !hasMessage) return;
    scrubBrowserUrl(url);

    // Callback URLs can be crafted by anyone, so never display their text: map known codes
    // to the app's own wording and fall back to a generic message.
    if (hasError) {
      setLinkError(linkErrorMessage(params.get('error_code') || params.get('error')));
      return;
    }
    if (hasMessage && !code) {
      setLinkNotice(EMAIL_CHANGE_HALFWAY_MESSAGE);
      return;
    }

    // Never trust tokens from a URL: redeem the one-time code with this device's PKCE verifier.
    // A recovery exchange emits PASSWORD_RECOVERY, which sets recoveryPending (see listener below).
    const { data: before } = await supabase.auth.getSession();
    const { error } = await supabase.auth.exchangeCodeForSession(code!, {
      flowId: params.get('sb_flow_id') ?? undefined,
    });
    if (error) {
      setLinkError(error.name === 'AuthPKCECodeVerifierMissingError' ? OTHER_DEVICE_MESSAGE : error.message);
      return;
    }
    setLinkNotice(before.session ? 'Email address updated' : 'Email confirmed. Welcome to PalatePass!');
  }, []);

  useEffect(() => {
    if (!supabaseConfigured) return;
    let active = true;
    let stopLinks: (() => void) | undefined;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setLoading(false);
      // Handle links only after the stored session is known, so a link's session replaces it.
      stopLinks = onAuthCallbackUrl((url) => void handleAuthCallback(url));
    });
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      // Same handler → one render: the main app never flashes ahead of the new-password screen.
      if (event === 'PASSWORD_RECOVERY') setRecoveryPending(true);
      if (event === 'SIGNED_OUT') setRecoveryPending(false);
      setSession(next);
    });
    return () => {
      active = false;
      stopLinks?.();
      data.subscription.unsubscribe();
    };
  }, [handleAuthCallback]);

  const value = useMemo<AuthContextValue>(() => {
    const runSignOutHooks = async (accountDeleted: boolean) => {
      for (const hook of signOutHooks) {
        try {
          await hook({ accountDeleted });
        } catch (err) {
          console.warn('Sign-out hook failed:', err);
        }
      }
    };

    return {
      session,
      user: session?.user ?? null,
      loading,
      configured: supabaseConfigured,
      recoveryPending,
      linkError,
      linkNotice,
      clearLinkMessages() {
        setLinkError(null);
        setLinkNotice(null);
      },

      async signIn(email, password) {
        check(await supabase.auth.signInWithPassword({ email, password }));
      },

      async signUp(email, password, displayName) {
        const { data } = check(
          await supabase.auth.signUp({
            email,
            password,
            options: { data: { display_name: displayName }, emailRedirectTo: authRedirectUrl() },
          })
        );
        // No session back means email confirmation is on: a link was emailed.
        return !data.session;
      },

      async resendSignupLink(email) {
        check(await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: authRedirectUrl() } }));
      },

      async resetPassword(email) {
        check(await supabase.auth.resetPasswordForEmail(email, { redirectTo: authRedirectUrl() }));
      },

      async completeRecovery(newPassword) {
        check(await supabase.auth.updateUser({ password: newPassword }));
        setRecoveryPending(false);
      },

      async updatePassword(password) {
        check(await supabase.auth.updateUser({ password }));
      },

      async updateEmail(email) {
        check(await supabase.auth.updateUser({ email }, { emailRedirectTo: authRedirectUrl() }));
      },

      async updateDisplayName(name) {
        check(await supabase.auth.updateUser({ data: { display_name: name } }));
      },

      async signOut() {
        await runSignOutHooks(false);
        check(await supabase.auth.signOut());
      },

      async deleteAccount() {
        const token = session?.access_token;
        if (!token) throw new Error('Not signed in');
        const res = await fetch(apiUrl('/api/account'), {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok && res.status !== 204) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || `Account deletion failed (${res.status})`);
        }
        // The user no longer exists server-side; clear local caches without flushing data.
        await runSignOutHooks(true);
        await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
        setSession(null);
      },
    };
  }, [session, loading, recoveryPending, linkError, linkNotice]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
