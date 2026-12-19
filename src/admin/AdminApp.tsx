import React, { useCallback, useEffect, useState } from 'react';
import { History, Inbox, LogOut, MapPin, ShieldAlert, Users } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import type { VenueStatus } from '../types/dining';
import { AdminApiError, adminApi, type StaffMe } from './adminApi';
import { ErrorBanner, inputClass, primaryButtonClass, secondaryButtonClass, Spinner } from './ui';
import { PlacesView } from './views/PlacesView';
import { ReviewQueueView } from './views/ReviewQueueView';
import { UsersView } from './views/UsersView';
import { ActivityView } from './views/ActivityView';

type Section = 'places' | 'review' | 'users' | 'activity';

const Centered: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-h-screen flex items-center justify-center px-6 font-sans">
    <div className="w-full max-w-sm flex flex-col gap-4">{children}</div>
  </div>
);

const Brand = () => (
  <div className="flex items-center gap-2.5">
    <span className="w-8 h-8 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center font-extrabold">Q</span>
    <span className="font-display font-bold">
      QRLocs <span className="text-slate-500 font-medium">· admin</span>
    </span>
  </div>
);

function SignIn() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Centered>
      <Brand />
      <form onSubmit={submit} className="flex flex-col gap-3 p-5 rounded-2xl bg-[#121824] border border-[#202b3f]">
        <p className="text-sm text-slate-400">Sign in with your QRLocs staff account.</p>
        <input className={inputClass} type="email" autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input
          className={inputClass}
          type="password"
          autoComplete="current-password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <ErrorBanner message={error} />
        <button className={primaryButtonClass} disabled={busy || !email || !password}>
          {busy && <Spinner />} Sign in
        </button>
      </form>
    </Centered>
  );
}

export default function AdminApp() {
  const { configured, loading, session, user, signOut } = useAuth();
  const [me, setMe] = useState<StaffMe | null>(null);
  const [meError, setMeError] = useState<{ status: number; message: string } | null>(null);
  const [section, setSection] = useState<Section>('places');
  const [counts, setCounts] = useState<Record<VenueStatus, number> | null>(null);

  useEffect(() => {
    setMe(null);
    setMeError(null);
    if (!user) return;
    adminApi
      .me()
      .then(setMe)
      .catch((err) =>
        setMeError({ status: err instanceof AdminApiError ? err.status : 0, message: err instanceof Error ? err.message : 'Failed' })
      );
  }, [user?.id]);

  const refreshCounts = useCallback(() => {
    adminApi.venueCounts().then(setCounts).catch(() => {});
  }, []);

  useEffect(() => {
    if (me) refreshCounts();
  }, [me, refreshCounts]);

  if (!configured) {
    return (
      <Centered>
        <Brand />
        <p className="text-sm text-slate-400">
          Set <code className="font-mono text-amber-400">VITE_SUPABASE_URL</code> and{' '}
          <code className="font-mono text-amber-400">VITE_SUPABASE_ANON_KEY</code>, then restart or rebuild.
        </p>
      </Centered>
    );
  }

  if (loading || (user && !me && !meError)) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500">
        <Spinner className="w-6 h-6" />
      </div>
    );
  }

  if (!session || !user) return <SignIn />;

  if (meError || !me) {
    return (
      <Centered>
        <Brand />
        <div className="p-5 rounded-2xl bg-[#121824] border border-[#202b3f] flex flex-col gap-3">
          <div className="flex items-center gap-2 font-semibold">
            <ShieldAlert className="w-5 h-5 text-rose-300" />
            {meError?.status === 403 ? 'No access' : 'Could not open the admin panel'}
          </div>
          <p className="text-sm text-slate-400">
            {meError?.status === 403
              ? `${user.email} isn't a staff account. Ask an admin to give you the moderator or admin role.`
              : meError?.message}
          </p>
          <button className={secondaryButtonClass} onClick={() => void signOut()}>
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      </Centered>
    );
  }

  const nav: Array<{ id: Section; label: string; icon: React.ReactNode; badge?: number; hidden?: boolean }> = [
    { id: 'places', label: 'Places', icon: <MapPin className="w-4 h-4" /> },
    { id: 'review', label: 'Review queue', icon: <Inbox className="w-4 h-4" />, badge: counts?.pending },
    { id: 'users', label: 'Users', icon: <Users className="w-4 h-4" /> },
    { id: 'activity', label: 'Activity', icon: <History className="w-4 h-4" />, hidden: me.role !== 'admin' },
  ];

  return (
    <div className="min-h-screen flex font-sans">
      <aside className="w-60 shrink-0 h-screen sticky top-0 flex flex-col gap-6 p-4 border-r border-[#202b3f] bg-[#0d121c]">
        <Brand />
        <nav className="flex flex-col gap-1">
          {nav
            .filter((n) => !n.hidden)
            .map((n) => (
              <button
                key={n.id}
                onClick={() => setSection(n.id)}
                className={`h-9 px-3 rounded-lg flex items-center gap-2.5 text-sm transition-colors ${
                  section === n.id ? 'bg-amber-400/10 text-amber-300' : 'text-slate-400 hover:text-slate-100 hover:bg-[#121824]'
                }`}
              >
                {n.icon}
                <span className="flex-1 text-left">{n.label}</span>
                {!!n.badge && <span className="font-mono text-xs text-amber-300">{n.badge}</span>}
              </button>
            ))}
        </nav>
        <div className="mt-auto flex flex-col gap-2 text-xs">
          <div className="text-slate-400 truncate" title={me.email}>
            {me.email}
          </div>
          <div className="text-amber-300">{me.role}</div>
          <a href="/" className="text-slate-500 hover:text-slate-300">
            ← Back to app
          </a>
          <button className={`${secondaryButtonClass} mt-2`} onClick={() => void signOut()}>
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-8 max-w-6xl">
        {section === 'places' && <PlacesView onCatalogChanged={refreshCounts} />}
        {section === 'review' && <ReviewQueueView onCatalogChanged={refreshCounts} />}
        {section === 'users' && <UsersView me={me} />}
        {section === 'activity' && me.role === 'admin' && <ActivityView />}
      </main>
    </div>
  );
}
