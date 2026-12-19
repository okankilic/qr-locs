import React, { useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import { TasteRadar, AXIS_META } from '../../components/TasteRadar';
import { DEFAULT_FLAVOR, qrMatchKey } from '../../lib/qrMatch';
import type { CatalogVenueRow, VenueType } from '../../types/dining';
import { adminApi, type VenueInput } from '../adminApi';
import {
  dangerButtonClass,
  ErrorBanner,
  formatDate,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
  Spinner,
  STATUS_TEXT,
} from '../ui';

const VENUE_TYPES: VenueType[] = ['restaurant', 'bar', 'cafe', 'bistro'];
const PRICE_TIERS: VenueInput['price_tier'][] = ['$', '$$', '$$$', '$$$$'];

function toInput(row: CatalogVenueRow | null): VenueInput {
  return {
    qr_payload: row?.qr_payload ?? '',
    name: row?.name ?? '',
    type: row?.type ?? 'restaurant',
    cuisine: row?.cuisine ?? '',
    menu_url: row?.menu_url ?? '',
    price_tier: row?.price_tier ?? '$$',
    flavor_profile: { ...DEFAULT_FLAVOR, ...row?.flavor_profile },
    vibe: row?.vibe ?? '',
    signature_items: row?.signature_items?.length ? [...row.signature_items] : [''],
    featured: row?.featured ?? false,
    hero_image: row?.hero_image ?? '',
    location: {
      // NaN = not set (user submissions have no real coordinates); shown blank, refused on save.
      lat: typeof row?.location?.lat === 'number' ? row.location.lat : NaN,
      lng: typeof row?.location?.lng === 'number' ? row.location.lng : NaN,
      address: row?.location?.address ?? '',
      district: row?.location?.district ?? '',
      city: row?.location?.city ?? '',
    },
  };
}

interface PlaceEditorProps {
  /** null = create a new place */
  venue: CatalogVenueRow | null;
  /** review: approve/reject buttons instead of plain save */
  mode: 'edit' | 'review';
  onClose: () => void;
  onChanged: () => void;
}

export const PlaceEditor: React.FC<PlaceEditorProps> = ({ venue, mode, onClose, onChanged }) => {
  const [form, setForm] = useState<VenueInput>(() => toInput(venue));
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const set = <K extends keyof VenueInput>(key: K, value: VenueInput[K]) => setForm((f) => ({ ...f, [key]: value }));
  const setLoc = (key: keyof VenueInput['location'], value: string | number) =>
    setForm((f) => ({ ...f, location: { ...f.location, [key]: value } }));

  const payload = (): VenueInput => ({
    ...form,
    signature_items: form.signature_items.map((s) => s.trim()).filter(Boolean),
  });

  const run = async (key: string, action: () => Promise<unknown>) => {
    setBusy(key);
    setError(null);
    try {
      await action();
      onChanged();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(null);
    }
  };

  const save = () =>
    run('save', () => (venue ? adminApi.updateVenue(venue.id, payload()) : adminApi.createVenue(payload())));

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <aside className="relative w-full max-w-3xl h-full overflow-y-auto bg-[#0e131d] border-l border-[#202b3f] shadow-2xl">
        <header className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-[#0e131d]/95 backdrop-blur border-b border-[#202b3f]">
          <div>
            <h2 className="text-base font-bold font-display">
              {venue ? (mode === 'review' ? 'Review submission' : 'Edit place') : 'New place'}
            </h2>
            {venue && (
              <p className="text-xs text-slate-400 mt-0.5">
                <span className={STATUS_TEXT[venue.status]}>{venue.status}</span> · submitted {formatDate(venue.created_at)}
                {venue.submission_count > 1 && ` · scanned by ${venue.submission_count} users`}
                {venue.reviewed_at && ` · reviewed ${formatDate(venue.reviewed_at)}`}
              </p>
            )}
          </div>
          <button className={secondaryButtonClass} onClick={onClose} aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-6 flex flex-col gap-6">
          <ErrorBanner message={error} onDismiss={() => setError(null)} />

          {/* Identity */}
          <section className="grid grid-cols-2 gap-4">
            <Field label="Name" className="col-span-2">
              <input className={inputClass} value={form.name} onChange={(e) => set('name', e.target.value)} />
            </Field>
            <Field label="QR payload" className="col-span-2" hint={form.qr_payload ? `Matches scans of: ${qrMatchKey(form.qr_payload)}` : undefined}>
              <input
                className={`${inputClass} font-mono text-xs`}
                value={form.qr_payload}
                placeholder="https://example.com/menu?table=1"
                onChange={(e) => set('qr_payload', e.target.value)}
              />
            </Field>
            <Field label="Type">
              <select className={inputClass} value={form.type} onChange={(e) => set('type', e.target.value as VenueType)}>
                {VENUE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Price tier">
              <select
                className={inputClass}
                value={form.price_tier}
                onChange={(e) => set('price_tier', e.target.value as VenueInput['price_tier'])}
              >
                {PRICE_TIERS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Cuisine">
              <input className={inputClass} value={form.cuisine} onChange={(e) => set('cuisine', e.target.value)} />
            </Field>
            <Field label="Menu URL">
              <input className={inputClass} value={form.menu_url} onChange={(e) => set('menu_url', e.target.value)} />
            </Field>
            <Field label="Vibe" className="col-span-2">
              <textarea
                className={`${inputClass} h-16 py-2 resize-none`}
                value={form.vibe}
                onChange={(e) => set('vibe', e.target.value)}
              />
            </Field>
            <Field label="Hero image URL" className="col-span-2">
              <input className={inputClass} value={form.hero_image} onChange={(e) => set('hero_image', e.target.value)} />
            </Field>
          </section>

          {/* Location */}
          <section className="grid grid-cols-6 gap-4">
            <Field label="Address" className="col-span-3">
              <input className={inputClass} value={form.location.address} onChange={(e) => setLoc('address', e.target.value)} />
            </Field>
            <Field label="District" className="col-span-3">
              <input className={inputClass} value={form.location.district} onChange={(e) => setLoc('district', e.target.value)} />
            </Field>
            <Field label="City" className="col-span-2">
              <input className={inputClass} value={form.location.city} onChange={(e) => setLoc('city', e.target.value)} />
            </Field>
            <Field label="Latitude" className="col-span-2">
              <input
                type="number"
                step="0.0001"
                className={`${inputClass} font-mono`}
                placeholder="required"
                value={Number.isFinite(form.location.lat) ? form.location.lat : ''}
                onChange={(e) => setLoc('lat', e.target.valueAsNumber)}
              />
            </Field>
            <Field label="Longitude" className="col-span-2">
              <input
                type="number"
                step="0.0001"
                className={`${inputClass} font-mono`}
                placeholder="required"
                value={Number.isFinite(form.location.lng) ? form.location.lng : ''}
                onChange={(e) => setLoc('lng', e.target.valueAsNumber)}
              />
            </Field>
          </section>

          {/* Flavor */}
          <section className="grid grid-cols-[1fr_auto] gap-6 items-center">
            <div className="flex flex-col gap-3">
              <span className={labelClass}>Flavor profile</span>
              {AXIS_META.map(({ key, label, sub }) => (
                <label key={key} className="grid grid-cols-[140px_1fr_40px] items-center gap-3 text-sm">
                  <span>
                    {label} <span className="text-[11px] text-slate-500">· {sub}</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={form.flavor_profile[key]}
                    onChange={(e) => set('flavor_profile', { ...form.flavor_profile, [key]: Number(e.target.value) })}
                    className="accent-amber-400"
                  />
                  <span className="font-mono text-xs text-right text-amber-300">{form.flavor_profile[key]}</span>
                </label>
              ))}
            </div>
            <TasteRadar userVector={form.flavor_profile} size={220} />
          </section>

          {/* Signature items */}
          <section className="flex flex-col gap-2">
            <span className={labelClass}>Signature items</span>
            {form.signature_items.map((item, i) => (
              <div key={i} className="flex gap-2">
                <input
                  className={inputClass}
                  value={item}
                  onChange={(e) =>
                    set(
                      'signature_items',
                      form.signature_items.map((s, j) => (j === i ? e.target.value : s))
                    )
                  }
                />
                <button
                  className={secondaryButtonClass}
                  aria-label="Remove item"
                  onClick={() => set('signature_items', form.signature_items.filter((_, j) => j !== i))}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
            {form.signature_items.length < 8 && (
              <button
                className={`${secondaryButtonClass} self-start`}
                onClick={() => set('signature_items', [...form.signature_items, ''])}
              >
                <Plus className="w-4 h-4" /> Add item
              </button>
            )}
          </section>

          <label className="flex items-center gap-3 text-sm cursor-pointer select-none">
            <input
              type="checkbox"
              checked={form.featured}
              onChange={(e) => set('featured', e.target.checked)}
              className="w-4 h-4 accent-amber-400"
            />
            Featured · shown as a sample code in the app&apos;s scanner (approved places only)
          </label>
        </div>

        <footer className="sticky bottom-0 flex items-center justify-between gap-3 px-6 py-4 bg-[#0e131d]/95 backdrop-blur border-t border-[#202b3f]">
          <div>
            {venue &&
              (confirmDelete ? (
                <span className="flex items-center gap-2 text-sm text-rose-200">
                  Delete permanently?
                  <button className={dangerButtonClass} disabled={busy !== null} onClick={() => run('delete', () => adminApi.deleteVenue(venue.id))}>
                    {busy === 'delete' ? <Spinner /> : 'Delete'}
                  </button>
                  <button className={secondaryButtonClass} onClick={() => setConfirmDelete(false)}>
                    Cancel
                  </button>
                </span>
              ) : (
                <button className={dangerButtonClass} onClick={() => setConfirmDelete(true)}>
                  <Trash2 className="w-4 h-4" /> Delete
                </button>
              ))}
          </div>
          <div className="flex items-center gap-2">
            {mode === 'review' && venue ? (
              <>
                <button
                  className={dangerButtonClass}
                  disabled={busy !== null}
                  onClick={() => run('reject', () => adminApi.reviewVenue(venue.id, 'reject'))}
                >
                  {busy === 'reject' ? <Spinner /> : <X className="w-4 h-4" />} Reject
                </button>
                <button
                  className={primaryButtonClass}
                  disabled={busy !== null}
                  onClick={() => run('approve', () => adminApi.reviewVenue(venue.id, 'approve', payload()))}
                >
                  {busy === 'approve' ? <Spinner /> : <Check className="w-4 h-4" />} Save & approve
                </button>
              </>
            ) : (
              <>
                <button className={secondaryButtonClass} onClick={onClose}>
                  Cancel
                </button>
                <button className={primaryButtonClass} disabled={busy !== null} onClick={save}>
                  {busy === 'save' ? <Spinner /> : <Check className="w-4 h-4" />} {venue ? 'Save' : 'Create place'}
                </button>
              </>
            )}
          </div>
        </footer>
      </aside>
    </div>
  );
};

const Field: React.FC<{ label: string; className?: string; hint?: string; children: React.ReactNode }> = ({
  label,
  className = '',
  hint,
  children,
}) => (
  <label className={`flex flex-col gap-1.5 ${className}`}>
    <span className={labelClass}>{label}</span>
    {children}
    {hint && <span className="text-[11px] text-slate-500 font-mono truncate">{hint}</span>}
  </label>
);
