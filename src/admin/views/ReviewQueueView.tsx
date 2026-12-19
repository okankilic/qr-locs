import React, { useCallback, useEffect, useState } from 'react';
import { Check, Inbox, PencilLine, X } from 'lucide-react';
import type { CatalogVenueRow } from '../../types/dining';
import { adminApi, type Paged } from '../adminApi';
import { dangerButtonClass, ErrorBanner, formatDate, Pager, panelClass, primaryButtonClass, secondaryButtonClass, Spinner } from '../ui';
import { PlaceEditor } from './PlaceEditor';

/** Venues users scanned that weren't in the catalog, most-requested first. */
export const ReviewQueueView: React.FC<{ onCatalogChanged: () => void }> = ({ onCatalogChanged }) => {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged<CatalogVenueRow> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState<CatalogVenueRow | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await adminApi.venues({ status: 'pending', page }));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load the queue');
    }
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  const changed = () => {
    void load();
    onCatalogChanged();
  };

  const decide = async (venue: CatalogVenueRow, decision: 'approve' | 'reject') => {
    setBusy(`${venue.id}:${decision}`);
    try {
      await adminApi.reviewVenue(venue.id, decision);
      changed();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Review failed');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-bold font-display">Review queue</h1>
        <p className="text-sm text-slate-400">
          Unknown venues users scanned, with AI-guessed details. Approve to add them to the shared catalog.
        </p>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError(null)} />

      {!data && !error && (
        <div className="py-16 text-center text-slate-500">
          <Spinner className="w-5 h-5 inline" />
        </div>
      )}

      {data && data.items.length === 0 && (
        <div className={`${panelClass} py-16 flex flex-col items-center gap-2 text-slate-400`}>
          <Inbox className="w-8 h-8 text-slate-600" />
          Nothing waiting for review.
        </div>
      )}

      {data && data.items.length > 0 && (
        <div className={`${panelClass} overflow-hidden`}>
          <ul>
            {data.items.map((v) => (
              <li key={v.id} className="px-4 py-4 border-b border-[#202b3f]/60 last:border-0 flex items-center gap-4">
                <div className="flex-1 min-w-0">
                  <div className="font-medium">
                    {v.name}
                    <span className="text-slate-500 font-normal">
                      {' '}
                      · {v.type} · {v.cuisine || '—'} · {v.price_tier}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 truncate">
                    QR {v.qr_payload} · menu {v.menu_url || '—'}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    {typeof v.location?.lat !== 'number' && <span className="text-amber-300">Needs a location · </span>}
                    Scanned by {v.submission_count} {v.submission_count === 1 ? 'user' : 'users'} · first {formatDate(v.created_at)}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button className={dangerButtonClass} disabled={busy !== null} onClick={() => decide(v, 'reject')}>
                    {busy === `${v.id}:reject` ? <Spinner /> : <X className="w-4 h-4" />} Reject
                  </button>
                  <button className={secondaryButtonClass} disabled={busy !== null} onClick={() => setEditing(v)}>
                    <PencilLine className="w-4 h-4" /> Edit & approve
                  </button>
                  <button className={primaryButtonClass} disabled={busy !== null} onClick={() => decide(v, 'approve')}>
                    {busy === `${v.id}:approve` ? <Spinner /> : <Check className="w-4 h-4" />} Approve
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
        </div>
      )}

      {editing && <PlaceEditor venue={editing} mode="review" onClose={() => setEditing(null)} onChanged={changed} />}
    </div>
  );
};
