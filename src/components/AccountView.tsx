import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Cloud, CloudOff, KeyRound, Loader2, LogOut, Mail, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import type { DinerProfile } from '../types/dining';
import type { SyncStatus } from '../lib/useUserData';
import { tapLight, tapSuccess } from '../native/haptics';
import { inputClass, primaryButtonClass } from './AuthScreen';
import { isNative } from '../native/platform';
import { useMyRole } from '../lib/useMyRole';

interface AccountViewProps {
  userProfile: DinerProfile;
  onUpdateProfile: (updated: DinerProfile) => void;
  syncStatus: SyncStatus;
  onToast: (msg: string) => void;
}

const sectionClass = 'p-4 rounded-2xl bg-[#121824] border border-[#202b3f] flex flex-col gap-3';
const sectionTitleClass = 'text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5';
const secondaryButtonClass =
  'min-h-[44px] px-4 rounded-xl border border-[#2a3750] bg-[#0d121c] hover:border-amber-400/50 disabled:opacity-60 text-sm font-medium text-slate-100 flex items-center justify-center gap-2 transition-colors';

const SYNC_LABEL: Record<SyncStatus, string> = {
  loading: 'Loading account data…',
  synced: 'All changes synced',
  saving: 'Saving…',
  offline: 'Offline · changes kept on this device',
};

function useAction(onError: (msg: string) => void) {
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (key: string, action: () => Promise<void>) => {
    setBusy(key);
    try {
      await action();
    } catch (err) {
      tapLight();
      onError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(null);
    }
  };
  return { busy, run };
}

export const AccountView: React.FC<AccountViewProps> = ({ userProfile, onUpdateProfile, syncStatus, onToast }) => {
  const auth = useAuth();
  const role = useMyRole(auth.user?.id);
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useAction(setError);

  const [name, setName] = useState(userProfile.name);
  const [newEmail, setNewEmail] = useState('');
  const [emailLinkSentTo, setEmailLinkSentTo] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteText, setDeleteText] = useState('');

  const succeed = (msg: string) => {
    setError(null);
    tapSuccess();
    onToast(msg);
  };

  const saveName = () =>
    run('name', async () => {
      const trimmed = name.trim();
      if (!trimmed) throw new Error('Display name cannot be empty');
      await auth.updateDisplayName(trimmed);
      onUpdateProfile({ ...userProfile, name: trimmed });
      succeed('Display name updated');
    });

  const requestEmailChange = () =>
    run('email', async () => {
      const target = newEmail.trim();
      await auth.updateEmail(target);
      setEmailLinkSentTo(target);
      setNewEmail('');
      setError(null);
      onToast('Confirmation links sent');
    });

  const savePassword = () =>
    run('password', async () => {
      if (newPassword.length < 8) throw new Error('Password must be at least 8 characters');
      await auth.updatePassword(newPassword);
      setNewPassword('');
      succeed('Password updated');
    });

  const SyncIcon = syncStatus === 'offline' ? CloudOff : Cloud;

  return (
    <div className="flex flex-col min-h-full pb-28 px-5 pt-4 gap-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-100 font-display">Account</h1>
        <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5">
          <span className="truncate">{auth.user?.email}</span>
          <span>·</span>
          <SyncIcon className={`w-3.5 h-3.5 shrink-0 ${syncStatus === 'offline' ? 'text-rose-400' : 'text-amber-400'}`} />
          <span className="whitespace-nowrap">{SYNC_LABEL[syncStatus]}</span>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2.5">
          {error}
        </p>
      )}

      {/* Display name */}
      <section className={sectionClass}>
        <h2 className={sectionTitleClass}>
          <UserRound className="w-3.5 h-3.5" /> Display name
        </h2>
        <div className="flex gap-2">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} autoComplete="nickname" />
          <button
            className={secondaryButtonClass}
            disabled={busy !== null || name.trim() === userProfile.name}
            onClick={saveName}
          >
            {busy === 'name' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save'}
          </button>
        </div>
      </section>

      {/* Email */}
      <section className={sectionClass}>
        <h2 className={sectionTitleClass}>
          <Mail className="w-3.5 h-3.5" /> Change email
        </h2>
        {emailLinkSentTo && (
          <p className="text-xs text-amber-300 bg-amber-400/10 border border-amber-400/20 rounded-xl px-3 py-2.5">
            Confirmation links were sent to your current address and to {emailLinkSentTo}. Open both to finish
            the change.
          </p>
        )}
        <div className="flex gap-2">
          <input
            className={inputClass}
            type="email"
            inputMode="email"
            autoCapitalize="none"
            placeholder="New email address"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
          />
          <button className={secondaryButtonClass} disabled={busy !== null || !newEmail.trim()} onClick={requestEmailChange}>
            {busy === 'email' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Send link'}
          </button>
        </div>
      </section>

      {/* Password */}
      <section className={sectionClass}>
        <h2 className={sectionTitleClass}>
          <KeyRound className="w-3.5 h-3.5" /> Change password
        </h2>
        <div className="flex gap-2">
          <input
            className={inputClass}
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <button className={secondaryButtonClass} disabled={busy !== null || !newPassword} onClick={savePassword}>
            {busy === 'password' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Update'}
          </button>
        </div>
      </section>

      {/* Staff only, web only: the admin panel is a separate page (/admin) */}
      {!isNative() && (role === 'admin' || role === 'moderator') && (
        <a href="/admin" className={secondaryButtonClass}>
          <ShieldCheck className="w-4 h-4 text-amber-400" />
          Admin panel · {role}
        </a>
      )}

      {/* Sign out */}
      <button
        className={secondaryButtonClass}
        disabled={busy !== null}
        onClick={() => run('signout', () => auth.signOut())}
      >
        {busy === 'signout' ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
        Sign out
      </button>

      {/* Danger zone */}
      <section className="p-4 rounded-2xl bg-rose-500/5 border border-rose-500/20 flex flex-col gap-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
          <Trash2 className="w-3.5 h-3.5" /> Delete account
        </h2>
        <p className="text-xs text-slate-400">
          Permanently removes your account, flavor profile, vault and visit logs. This can&apos;t be undone.
        </p>
        <button
          className="min-h-[44px] rounded-xl border border-rose-500/40 text-rose-300 hover:bg-rose-500/10 text-sm font-medium transition-colors"
          onClick={() => {
            setDeleteText('');
            setConfirmDelete(true);
          }}
        >
          Delete my account
        </button>
      </section>

      {/* Delete confirmation sheet (no window.confirm: it blocks the native WebView) */}
      <AnimatePresence>
        {confirmDelete && (
          <motion.div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => busy === null && setConfirmDelete(false)}
          >
            <motion.div
              className="w-full max-w-md bg-[#121824] border-t border-[#2a3750] rounded-t-3xl p-5 pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] flex flex-col gap-3"
              initial={{ y: 40 }}
              animate={{ y: 0 }}
              exit={{ y: 40 }}
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-lg font-bold font-display text-slate-100">Delete your account?</h3>
              <p className="text-xs text-slate-400">
                Type <span className="font-mono text-rose-300">DELETE</span> to confirm. All your QRLocs data will be erased.
              </p>
              <input
                className={inputClass}
                autoCapitalize="characters"
                value={deleteText}
                onChange={(e) => setDeleteText(e.target.value)}
                placeholder="DELETE"
              />
              {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
              <button
                className={`${primaryButtonClass} !bg-rose-500 hover:!bg-rose-400 !text-white !shadow-none`}
                disabled={deleteText !== 'DELETE' || busy !== null}
                onClick={() =>
                  run('delete', async () => {
                    await auth.deleteAccount();
                  })
                }
              >
                {busy === 'delete' && <Loader2 className="w-4 h-4 animate-spin" />}
                Permanently delete
              </button>
              <button
                className="min-h-[44px] text-sm text-slate-400 hover:text-slate-100"
                disabled={busy !== null}
                onClick={() => setConfirmDelete(false)}
              >
                Cancel
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
