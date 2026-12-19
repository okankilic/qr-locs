import React, { useCallback, useEffect, useState } from 'react';
import type { AppRole } from '../../types/dining';
import { adminApi, type AdminUser, type Paged, type StaffMe } from '../adminApi';
import {
  dangerButtonClass,
  ErrorBanner,
  formatDate,
  inputClass,
  Pager,
  panelClass,
  SearchBox,
  secondaryButtonClass,
  Spinner,
  useDebounced,
} from '../ui';

const ROLES: AppRole[] = ['user', 'moderator', 'admin'];
const ROLE_TEXT: Record<AppRole, string> = { admin: 'text-amber-300', moderator: 'text-sky-300', user: 'text-slate-300' };

export const UsersView: React.FC<{ me: StaffMe }> = ({ me }) => {
  const [query, setQuery] = useState('');
  const q = useDebounced(query);
  const [roleFilter, setRoleFilter] = useState<AppRole | ''>('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged<AdminUser> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await adminApi.users({ q, role: roleFilter || undefined, page }));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [q, roleFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => setPage(1), [q, roleFilter]);

  const patchUser = (id: string, patch: Partial<AdminUser>) =>
    setData((d) => (d ? { ...d, items: d.items.map((u) => (u.id === id ? { ...u, ...patch } : u)) } : d));

  const act = async (key: string, action: () => Promise<void>) => {
    setBusy(key);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(null);
    }
  };

  const changeRole = (u: AdminUser, role: AppRole) =>
    act(`${u.id}:role`, async () => {
      await adminApi.setRole(u.id, role);
      patchUser(u.id, { role });
    });

  const toggleSuspend = (u: AdminUser) =>
    act(`${u.id}:suspend`, async () => {
      const res = await adminApi.setSuspended(u.id, !u.suspended);
      patchUser(u.id, { suspended: res.suspended });
    });

  /** Mirrors the server rules so forbidden buttons are disabled up front. */
  const canSuspend = (u: AdminUser) =>
    u.id !== me.id && (me.role === 'admin' ? u.role !== 'admin' || u.suspended : u.role === 'user');

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-bold font-display">Users</h1>
        <p className="text-sm text-slate-400">
          {me.role === 'admin'
            ? 'Assign roles and suspend accounts. Moderators manage places and can suspend regular users.'
            : 'Suspend regular user accounts. Only admins can change roles.'}
        </p>
      </div>

      <div className="flex items-center justify-between gap-4">
        <select
          className={`${inputClass} w-44`}
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as AppRole | '')}
        >
          <option value="">All roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        <SearchBox value={query} onChange={setQuery} placeholder="Search email or name…" />
      </div>

      <ErrorBanner message={error} onDismiss={() => setError(null)} />

      <div className={`${panelClass} overflow-hidden`}>
        <table className="w-full text-sm">
          <thead className="text-left text-[11px] uppercase tracking-wider text-slate-500 border-b border-[#202b3f]">
            <tr>
              <th className="px-4 py-3 font-semibold">User</th>
              <th className="px-4 py-3 font-semibold">Role</th>
              <th className="px-4 py-3 font-semibold">Joined · last sign-in</th>
              <th className="px-4 py-3 font-semibold">Vault · visits</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {data?.items.map((u) => (
              <tr key={u.id} className="border-b border-[#202b3f]/60 last:border-0">
                <td className="px-4 py-3">
                  <div className="font-medium">
                    {u.displayName || '—'}
                    {u.id === me.id && <span className="text-slate-500 font-normal"> · you</span>}
                  </div>
                  <div className="text-xs text-slate-400">
                    {u.email}
                    {!u.emailConfirmed && <span className="text-amber-300/80"> · unconfirmed</span>}
                  </div>
                </td>
                <td className="px-4 py-3">
                  {me.role === 'admin' ? (
                    <div className="flex items-center gap-2">
                      <select
                        className={`${inputClass} w-32 ${ROLE_TEXT[u.role]}`}
                        value={u.role}
                        disabled={busy !== null}
                        onChange={(e) => changeRole(u, e.target.value as AppRole)}
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      {busy === `${u.id}:role` && <Spinner />}
                    </div>
                  ) : (
                    <span className={ROLE_TEXT[u.role]}>{u.role}</span>
                  )}
                </td>
                <td className="px-4 py-3 text-slate-400">
                  {formatDate(u.createdAt)} · {formatDate(u.lastSignInAt)}
                </td>
                <td className="px-4 py-3 text-slate-300 font-mono text-xs">
                  {u.venues} · {u.visits}
                </td>
                <td className={`px-4 py-3 ${u.suspended ? 'text-rose-300' : 'text-emerald-300'}`}>
                  {u.suspended ? 'suspended' : 'active'}
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    className={u.suspended ? secondaryButtonClass : dangerButtonClass}
                    disabled={busy !== null || !canSuspend(u)}
                    onClick={() => toggleSuspend(u)}
                  >
                    {busy === `${u.id}:suspend` && <Spinner />}
                    {u.suspended ? 'Unsuspend' : 'Suspend'}
                  </button>
                </td>
              </tr>
            ))}
            {loading && !data && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  <Spinner className="w-5 h-5 inline" />
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {data && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
      </div>
    </div>
  );
};
