import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Star } from 'lucide-react';
import type { CatalogVenueRow, VenueStatus } from '../../types/dining';
import { adminApi, type Paged } from '../adminApi';
import { ErrorBanner, formatDate, Pager, panelClass, primaryButtonClass, SearchBox, Spinner, STATUS_TEXT, useDebounced } from '../ui';
import { PlaceEditor } from './PlaceEditor';

const FILTERS: Array<{ id: VenueStatus | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'approved', label: 'Approved' },
  { id: 'pending', label: 'Pending' },
  { id: 'rejected', label: 'Rejected' },
];

export const PlacesView: React.FC<{ onCatalogChanged: () => void }> = ({ onCatalogChanged }) => {
  const [filter, setFilter] = useState<VenueStatus | 'all'>('approved');
  const [query, setQuery] = useState('');
  const q = useDebounced(query);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged<CatalogVenueRow> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // undefined = closed, null = new place
  const [editing, setEditing] = useState<CatalogVenueRow | null | undefined>(undefined);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await adminApi.venues({ status: filter === 'all' ? undefined : filter, q, page }));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load places');
    } finally {
      setLoading(false);
    }
  }, [filter, q, page]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => setPage(1), [filter, q]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold font-display">Places</h1>
          <p className="text-sm text-slate-400">The shared QR catalog. Scans that match an approved place skip AI analysis.</p>
        </div>
        <button className={primaryButtonClass} onClick={() => setEditing(null)}>
          <Plus className="w-4 h-4" /> New place
        </button>
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-1 text-sm">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`h-9 px-3 rounded-lg transition-colors ${
                filter === f.id ? 'bg-amber-400/10 text-amber-300' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <SearchBox value={query} onChange={setQuery} placeholder="Search name, cuisine or QR…" />
      </div>

      <ErrorBanner message={error} />

      <div className={`${panelClass} overflow-hidden`}>
        <table className="w-full text-sm">
          <thead className="text-left text-[11px] uppercase tracking-wider text-slate-500 border-b border-[#202b3f]">
            <tr>
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Type · cuisine</th>
              <th className="px-4 py-3 font-semibold">City</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Updated</th>
            </tr>
          </thead>
          <tbody>
            {data?.items.map((v) => (
              <tr
                key={v.id}
                onClick={() => setEditing(v)}
                className="border-b border-[#202b3f]/60 last:border-0 hover:bg-[#161e2e] cursor-pointer"
              >
                <td className="px-4 py-3">
                  <div className="font-medium flex items-center gap-1.5">
                    {v.name}
                    {v.featured && <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" aria-label="Featured" />}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 truncate max-w-[320px]">{v.match_key}</div>
                </td>
                <td className="px-4 py-3 text-slate-300">
                  {v.type} · {v.cuisine || '—'} · {v.price_tier}
                </td>
                <td className="px-4 py-3 text-slate-300">{v.location?.city || '—'}</td>
                <td className={`px-4 py-3 ${STATUS_TEXT[v.status]}`}>
                  {v.status}
                  {v.status === 'pending' && v.submission_count > 1 && (
                    <span className="text-slate-500"> · ×{v.submission_count}</span>
                  )}
                </td>
                <td className="px-4 py-3 text-slate-400">{formatDate(v.updated_at)}</td>
              </tr>
            ))}
            {loading && !data && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                  <Spinner className="w-5 h-5 inline" />
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {data && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
      </div>

      {editing !== undefined && (
        <PlaceEditor
          venue={editing}
          mode={editing && editing.status !== 'approved' ? 'review' : 'edit'}
          onClose={() => setEditing(undefined)}
          onChanged={() => {
            void load();
            onCatalogChanged();
          }}
        />
      )}
    </div>
  );
};
