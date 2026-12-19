// Pure helpers shared by the client and server.ts (no browser or Supabase imports here).
import type { CatalogVenueRow, FlavorVector, VenueQRCode } from '../types/dining';

/**
 * Canonical catalog key for a QR payload. URLs: lowercase host + path, no query/hash and
 * no trailing slash, so per-table codes (`?table=04`, `?table=07`) resolve to one venue.
 * Anything else: trimmed and lowercased.
 */
export function qrMatchKey(payload: string): string {
  const raw = payload.trim();
  try {
    const url = new URL(raw);
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      const host = url.host.toLowerCase().replace(/^www\./, '');
      const path = decodeURIComponent(url.pathname).replace(/\/+$/, '').toLowerCase();
      return `${host}${path}`;
    }
  } catch {
    // not a URL
  }
  return raw.toLowerCase();
}

/** "Table 04" / "Seat counter-8" from a payload's query string, as the scanner shows it. */
export function tableFromPayload(payload: string): string | undefined {
  const m = payload.match(/[?&](table|seat|bar)=([^&#]+)/i);
  if (!m) return undefined;
  const label = m[1].toLowerCase() === 'table' ? 'Table' : 'Seat';
  return `${label} ${decodeURIComponent(m[2])}`;
}

export const FLAVOR_KEYS: Array<keyof FlavorVector> = ['umami', 'spicy', 'sweetAcid', 'bitterHerbal', 'richness'];

export const DEFAULT_FLAVOR: FlavorVector = { umami: 50, spicy: 50, sweetAcid: 50, bitterHerbal: 50, richness: 50 };

/** Catalog row → the app's venue shape. The id is prefixed so it never collides with local ids. */
export function rowToVenue(row: CatalogVenueRow, scannedPayload?: string): VenueQRCode {
  const payload = scannedPayload ?? row.qr_payload;
  return {
    id: `cat-${row.id}`,
    name: row.name,
    type: row.type,
    cuisine: row.cuisine,
    qrPayload: payload,
    menuUrl: row.menu_url,
    scannedAt: new Date().toISOString(),
    tableNumber: tableFromPayload(payload),
    location: {
      lat: Number(row.location?.lat ?? 0),
      lng: Number(row.location?.lng ?? 0),
      address: row.location?.address ?? '',
      district: row.location?.district ?? '',
      city: row.location?.city ?? '',
    },
    priceTier: row.price_tier,
    flavorProfile: { ...DEFAULT_FLAVOR, ...row.flavor_profile },
    vibe: row.vibe,
    signatureItems: row.signature_items ?? [],
    heroImage: row.hero_image ?? undefined,
    isVisited: false,
  };
}
