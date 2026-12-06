import { Share } from '@capacitor/share';
import type { VenueQRCode } from '../types/dining';
import { isNative } from './platform';
import { safeHttpUrl } from './openUrl';

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'unavailable';

/** Opens the native share sheet for a venue's menu; falls back to Web Share, then clipboard. */
export async function shareVenue(venue: Pick<VenueQRCode, 'name' | 'cuisine' | 'menuUrl'>): Promise<ShareOutcome> {
  const title = venue.name;
  const text = `${venue.name} · ${venue.cuisine} — menu via PalatePass`;
  const url = safeHttpUrl(venue.menuUrl);
  if (!url) return 'unavailable';

  try {
    if (isNative()) {
      await Share.share({ title, text, url, dialogTitle: 'Share this menu' });
      return 'shared';
    }
    if (navigator.share) {
      await navigator.share({ title, text, url });
      return 'shared';
    }
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      return 'copied';
    }
    return 'unavailable';
  } catch (err: any) {
    // User dismissing the sheet rejects on every platform.
    if (err?.name === 'AbortError' || /cancel/i.test(String(err?.message))) return 'cancelled';
    throw err;
  }
}
