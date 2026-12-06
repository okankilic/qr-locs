import React from 'react';
import { useAuth } from './auth/AuthContext';
import { AppShell } from './AppShell';
import { AuthScreen } from './components/AuthScreen';
import { SetPasswordScreen } from './components/SetPasswordScreen';

/** Login gate: the app itself only renders for a signed-in user. */
export default function App() {
  const { session, user, loading, configured, recoveryPending } = useAuth();

  if (!configured) {
    return (
      <div className="min-h-screen bg-[#0b0f15] text-slate-100 flex items-center justify-center px-6 font-sans">
        <div className="max-w-sm text-center space-y-3">
          <h1 className="text-lg font-bold font-display">Accounts aren&apos;t configured</h1>
          <p className="text-sm text-slate-400">
            Set <code className="font-mono text-amber-400">VITE_SUPABASE_URL</code> and{' '}
            <code className="font-mono text-amber-400">VITE_SUPABASE_ANON_KEY</code> in{' '}
            <code className="font-mono">.env</code>, then restart the dev server or rebuild.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0b0f15] flex items-center justify-center">
        <span className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-extrabold shadow-[0_0_18px_rgba(245,158,11,0.5)] animate-pulse">
          P
        </span>
      </div>
    );
  }

  if (!session || !user) return <AuthScreen />;

  // Arrived via a password-reset link: choose a new password before entering the app.
  if (recoveryPending) return <SetPasswordScreen />;

  // key: remount (fresh state, fresh load) when a different user signs in.
  return (
    <AppShell
      key={user.id}
      userId={user.id}
      displayName={(user.user_metadata?.display_name as string | undefined) || undefined}
    />
  );
}
