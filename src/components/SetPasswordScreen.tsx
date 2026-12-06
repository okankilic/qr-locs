import React, { useState } from 'react';
import { KeyRound, Loader2 } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { tapLight, tapSuccess } from '../native/haptics';
import { AuthFrame, FormMessage, MIN_PASSWORD, inputClass, primaryButtonClass } from './AuthScreen';

/** Shown after a password-reset link signs the user in, before the app itself. */
export const SetPasswordScreen: React.FC = () => {
  const auth = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < MIN_PASSWORD) return setError(`Password must be at least ${MIN_PASSWORD} characters`);
    if (password !== confirm) return setError('Passwords do not match');
    setBusy(true);
    try {
      await auth.completeRecovery(password);
      tapSuccess();
    } catch (err) {
      tapLight();
      setError(err instanceof Error ? err.message : 'Could not update password');
      setBusy(false);
    }
  };

  return (
    <AuthFrame>
      <form onSubmit={onSubmit} className="mt-10 flex flex-col gap-3">
        <div className="mb-2">
          <h1 className="text-2xl font-bold tracking-tight font-display">Choose a new password</h1>
          <p className="text-sm text-slate-400 mt-1">For {auth.user?.email}</p>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <KeyRound className="w-3 h-3" /> New password
          </span>
          <input
            className={inputClass}
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={`At least ${MIN_PASSWORD} characters`}
            required
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500">Confirm password</span>
          <input
            className={inputClass}
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
          />
        </label>

        {error && <FormMessage kind="error">{error}</FormMessage>}

        <button type="submit" disabled={busy} className={`${primaryButtonClass} mt-2`}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          Save password
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void auth.signOut().catch(() => {})}
          className="min-h-[44px] text-sm text-slate-400 hover:text-slate-100"
        >
          Cancel and sign out
        </button>
      </form>
    </AuthFrame>
  );
};
