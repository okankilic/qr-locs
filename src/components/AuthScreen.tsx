import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, KeyRound, Loader2, Mail, MailCheck, UserRound } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { tapLight, tapSuccess } from '../native/haptics';

type Mode = 'login' | 'signup' | 'checkEmail' | 'forgot';

export const MIN_PASSWORD = 8;

export const inputClass =
  'w-full min-h-[44px] px-3.5 rounded-xl bg-[#0d121c] border border-[#202b3f] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60 transition-colors';
export const primaryButtonClass =
  'w-full min-h-[44px] rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 shadow-md shadow-amber-400/20 active:scale-[0.99] transition-all';
const linkClass = 'min-h-[44px] px-2 text-xs text-slate-400 hover:text-amber-400 transition-colors';
const labelClass = 'text-[11px] font-mono uppercase tracking-wider text-slate-500 flex items-center gap-1.5';

/** Full-screen frame shared by the auth screens: brand mark + safe-area padding. */
export const AuthFrame: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-h-screen bg-[#0b0f15] text-slate-100 font-sans flex flex-col px-6 pt-[calc(env(safe-area-inset-top,0px)+2.5rem)] pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)]">
    <div className="w-full max-w-sm mx-auto flex-1 flex flex-col">
      <div className="flex items-center gap-2 text-lg font-bold tracking-tight font-display">
        <span className="w-8 h-8 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center font-extrabold text-sm shadow-[0_0_12px_rgba(245,158,11,0.5)]">
          P
        </span>
        PalatePass
      </div>
      {children}
    </div>
  </div>
);

export const FormMessage: React.FC<{ kind: 'error' | 'notice'; children: React.ReactNode }> = ({ kind, children }) =>
  kind === 'error' ? (
    <p role="alert" className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2.5">
      {children}
    </p>
  ) : (
    <p className="text-xs text-amber-300 bg-amber-400/10 border border-amber-400/20 rounded-xl px-3 py-2.5">{children}</p>
  );

export const AuthScreen: React.FC = () => {
  const auth = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const shownError = error ?? auth.linkError;

  const go = (next: Mode, message: string | null = null) => {
    setMode(next);
    setError(null);
    setNotice(message);
    auth.clearLinkMessages();
  };

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    auth.clearLinkMessages();
    try {
      await action();
    } catch (err) {
      tapLight();
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();

    switch (mode) {
      case 'login':
      case 'checkEmail':
        // checkEmail: "I've confirmed": works even if the link was opened on another device.
        return run(async () => {
          await auth.signIn(trimmedEmail, password);
          tapSuccess();
        });
      case 'signup':
        return run(async () => {
          if (password.length < MIN_PASSWORD) throw new Error(`Password must be at least ${MIN_PASSWORD} characters`);
          const needsConfirmation = await auth.signUp(trimmedEmail, password, displayName.trim());
          if (needsConfirmation) go('checkEmail');
          else tapSuccess();
        });
      case 'forgot':
        return run(async () => {
          await auth.resetPassword(trimmedEmail);
          setPassword('');
          go('login', `If an account exists for ${trimmedEmail}, a reset link is on its way. Open it on this device.`);
        });
    }
  };

  const titles: Record<Mode, { title: string; subtitle: string; cta: string }> = {
    login: { title: 'Welcome back', subtitle: 'Sign in to your palate, vault and logbook.', cta: 'Sign in' },
    signup: { title: 'Create your account', subtitle: 'Your taste profile, synced across devices.', cta: 'Create account' },
    checkEmail: {
      title: 'Check your email',
      subtitle: `We sent a confirmation link to ${email.trim()}. Open it on this device to sign in automatically, or open it anywhere and then sign in here.`,
      cta: "I've confirmed, sign in",
    },
    forgot: { title: 'Reset password', subtitle: "We'll email you a link to choose a new password.", cta: 'Send reset link' },
  };
  const t = titles[mode];

  return (
    <AuthFrame>
      <AnimatePresence mode="wait">
        <motion.form
          key={mode}
          onSubmit={onSubmit}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18 }}
          className="mt-10 flex flex-col gap-3"
        >
          {(mode === 'checkEmail' || mode === 'forgot') && (
            <button
              type="button"
              onClick={() => go('login')}
              className="self-start -ml-2 min-h-[44px] px-2 flex items-center gap-1 text-xs text-slate-400 hover:text-slate-100"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to sign in
            </button>
          )}

          {mode === 'checkEmail' && (
            <span className="w-12 h-12 rounded-2xl bg-amber-400/10 border border-amber-400/30 text-amber-400 flex items-center justify-center">
              <MailCheck className="w-6 h-6" />
            </span>
          )}

          <div className="mb-2">
            <h1 className="text-2xl font-bold tracking-tight font-display">{t.title}</h1>
            <p className="text-sm text-slate-400 mt-1">{t.subtitle}</p>
          </div>

          {notice && <FormMessage kind="notice">{notice}</FormMessage>}

          {mode === 'signup' && (
            <label className="flex flex-col gap-1.5">
              <span className={labelClass}>
                <UserRound className="w-3 h-3" /> Display name
              </span>
              <input
                className={inputClass}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                autoComplete="nickname"
                placeholder="How should we greet you?"
                required
              />
            </label>
          )}

          {(mode === 'login' || mode === 'signup' || mode === 'forgot') && (
            <label className="flex flex-col gap-1.5">
              <span className={labelClass}>
                <Mail className="w-3 h-3" /> Email
              </span>
              <input
                className={inputClass}
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </label>
          )}

          {(mode === 'login' || mode === 'signup') && (
            <label className="flex flex-col gap-1.5">
              <span className={labelClass}>
                <KeyRound className="w-3 h-3" /> Password
              </span>
              <input
                className={inputClass}
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'login' ? '••••••••' : `At least ${MIN_PASSWORD} characters`}
                required
              />
            </label>
          )}

          {shownError && <FormMessage kind="error">{shownError}</FormMessage>}

          <button type="submit" disabled={busy} className={`${primaryButtonClass} mt-2`}>
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {t.cta}
          </button>

          <div className="flex items-center justify-between mt-1">
            {mode === 'login' && (
              <>
                <button type="button" className={linkClass} onClick={() => go('forgot')}>
                  Forgot password?
                </button>
                <button type="button" className={linkClass} onClick={() => go('signup')}>
                  New here? <span className="text-amber-400 font-semibold">Create account</span>
                </button>
              </>
            )}
            {mode === 'signup' && (
              <button type="button" className={linkClass} onClick={() => go('login')}>
                Have an account? <span className="text-amber-400 font-semibold">Sign in</span>
              </button>
            )}
            {mode === 'checkEmail' && (
              <button
                type="button"
                className={linkClass}
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await auth.resendSignupLink(email.trim());
                    setNotice(`New link sent to ${email.trim()}.`);
                  })
                }
              >
                Resend link
              </button>
            )}
          </div>
        </motion.form>
      </AnimatePresence>
    </AuthFrame>
  );
};
