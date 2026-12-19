// Client access to the shared venue catalog (public.venues). Signed-in users can read
// approved venues and submit unknown ones for review; staff edits go through /api/admin.
import { supabase } from './supabase';
import { qrMatchKey, rowToVenue } from './qrMatch';
import type { CatalogVenueRow, VenueQRCode } from '../types/dining';

/** Columns app users may read (column grants in 0002_admin.sql); staff fields stay server-only. */
const PUBLIC_COLUMNS =
  'id, match_key, qr_payload, name, type, cuisine, menu_url, location, price_tier, flavor_profile, vibe, signature_items, hero_image, featured, status, updated_at';

/** Approved catalog venue for a scanned payload, or null (also null on network/DB errors). */
export async function findCatalogVenue(payload: string): Promise<VenueQRCode | null> {
  try {
    const { data, error } = await supabase
      .from('venues')
      .select(PUBLIC_COLUMNS)
      .eq('match_key', qrMatchKey(payload))
      .eq('status', 'approved')
      .maybeSingle();
    if (error || !data) return null;
    return rowToVenue(data as unknown as CatalogVenueRow, payload);
  } catch {
    return null;
  }
}

/** Featured venues, shown as scan presets. Empty on error. */
export async function fetchFeaturedVenues(): Promise<CatalogVenueRow[]> {
  try {
    const { data, error } = await supabase
      .from('venues')
      .select(PUBLIC_COLUMNS)
      .eq('status', 'approved')
      .eq('featured', true)
      .order('name')
      .limit(20);
    if (error || !data) return [];
    return data as unknown as CatalogVenueRow[];
  } catch {
    return [];
  }
}

/** Queue an unknown venue for staff review. Fire-and-forget: failures are only logged. */
export function submitPendingVenue(venue: VenueQRCode): void {
  // Only web links: other QR text (Wi-Fi credentials, tokens, vCards) never leaves the device.
  if (!/^https?:\/\//i.test(venue.qrPayload.trim())) return;
  void supabase
    .rpc('submit_venue', {
      p_match_key: qrMatchKey(venue.qrPayload),
      p_qr_payload: venue.qrPayload,
      p_name: venue.name,
      p_type: venue.type,
      p_cuisine: venue.cuisine,
      p_menu_url: venue.menuUrl,
      // The scanner only has placeholder coordinates for unknown venues: staff set the real
      // location before approving (the server refuses to approve without one).
      p_location: {},
      p_price_tier: venue.priceTier,
      p_flavor_profile: venue.flavorProfile,
      p_vibe: venue.vibe,
      p_signature_items: venue.signatureItems,
    })
    .then(({ error }) => {
      if (error) console.warn('Venue submission failed:', error.message);
    });
}
