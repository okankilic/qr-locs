// Small shared UI pieces for the admin panel (desktop-first, same palette as the app).
import React from 'react';
import { ChevronLeft, ChevronRight, Loader2, Search } from 'lucide-react';

export const panelClass = 'rounded-2xl bg-[#121824] border border-[#202b3f]';
export const inputClass =
  'w-full h-9 px-3 rounded-lg bg-[#0d121c] border border-[#202b3f] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60 transition-colors';
export const labelClass = 'text-[11px] font-semibold uppercase tracking-wider text-slate-400';
export const primaryButtonClass =
  'h-9 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors';
export const secondaryButtonClass =
  'h-9 px-3 rounded-lg border border-[#2a3750] bg-[#0d121c] hover:border-amber-400/50 disabled:opacity-50 disabled:hover:border-[#2a3750] text-sm text-slate-100 inline-flex items-center justify-center gap-2 transition-colors';
export const dangerButtonClass =
  'h-9 px-3 rounded-lg border border-rose-500/40 text-rose-300 hover:bg-rose-500/10 disabled:opacity-50 text-sm inline-flex items-center justify-center gap-2 transition-colors';

export function formatDate(iso: string | null | undefined, withTime = false): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return withTime
    ? d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    : d.toLocaleDateString(undefined, { dateStyle: 'medium' });
}

export const Spinner: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <Loader2 className={`${className} animate-spin`} />
);

export const SearchBox: React.FC<{ value: string; onChange: (v: string) => void; placeholder: string }> = ({
  value,
  onChange,
  placeholder,
}) => (
  <div className="relative w-72">
    <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
    <input className={`${inputClass} pl-9`} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
  </div>
);

export const Pager: React.FC<{ page: number; pageSize: number; total: number; onPage: (p: number) => void }> = ({
  page,
  pageSize,
  total,
  onPage,
}) => {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="flex items-center justify-between px-4 py-3 text-xs text-slate-400 border-t border-[#202b3f]">
      <span>
        {total === 0 ? 'No results' : `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}`}
      </span>
      <div className="flex items-center gap-2">
        <button className={secondaryButtonClass} disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="font-mono">
          {page} / {pages}
        </span>
        <button className={secondaryButtonClass} disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page">
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export const ErrorBanner: React.FC<{ message: string | null; onDismiss?: () => void }> = ({ message, onDismiss }) =>
  message ? (
    <div className="px-4 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200 flex items-center justify-between gap-4">
      <span>{message}</span>
      {onDismiss && (
        <button className="text-xs text-rose-300 hover:text-rose-100" onClick={onDismiss}>
          Dismiss
        </button>
      )}
    </div>
  ) : null;

/** Debounce a fast-changing value (search boxes). */
export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = React.useState(value);
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export const STATUS_TEXT: Record<string, string> = {
  approved: 'text-emerald-300',
  pending: 'text-amber-300',
  rejected: 'text-rose-300',
};
