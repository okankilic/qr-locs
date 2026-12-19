import React, { useEffect, useState } from 'react';
import { adminApi, type AuditEntry, type Paged } from '../adminApi';
import { ErrorBanner, formatDate, Pager, panelClass, Spinner } from '../ui';

/** One-line summary of an audit entry's details. */
function describe(e: AuditEntry): string {
  const d = e.details as Record<string, any>;
  switch (e.action) {
    case 'user.role':
      return `${d.email ?? e.target_id}: ${d.from} → ${d.to}`;
    case 'user.suspend':
    case 'user.unsuspend':
      return String(d.email ?? e.target_id);
    case 'venue.update':
      return `${d.name} · ${(d.fields ?? []).join(', ')}`;
    default:
      return String(d.name ?? d.email ?? e.target_id ?? '');
  }
}

export const ActivityView: React.FC = () => {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged<AuditEntry> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminApi
      .audit(page)
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load activity'));
  }, [page]);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-bold font-display">Activity</h1>
        <p className="text-sm text-slate-400">Every change made through this panel.</p>
      </div>

      <ErrorBanner message={error} />

      <div className={`${panelClass} overflow-hidden`}>
        <table className="w-full text-sm">
          <thead className="text-left text-[11px] uppercase tracking-wider text-slate-500 border-b border-[#202b3f]">
            <tr>
              <th className="px-4 py-3 font-semibold">When</th>
              <th className="px-4 py-3 font-semibold">Who</th>
              <th className="px-4 py-3 font-semibold">Action</th>
              <th className="px-4 py-3 font-semibold">Details</th>
            </tr>
          </thead>
          <tbody>
            {data?.items.map((e) => (
              <tr key={e.id} className="border-b border-[#202b3f]/60 last:border-0">
                <td className="px-4 py-3 text-slate-400 whitespace-nowrap">{formatDate(e.created_at, true)}</td>
                <td className="px-4 py-3 text-slate-300">{e.actor_email || '—'}</td>
                <td className="px-4 py-3 font-mono text-xs text-amber-300">{e.action}</td>
                <td className="px-4 py-3 text-slate-300">{describe(e)}</td>
              </tr>
            ))}
            {!data && !error && (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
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
