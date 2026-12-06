import { Browser } from '@capacitor/browser';
import { isNative } from './platform';

/** Returns the normalized URL if it is http(s), otherwise null (blocks javascript:, data:, intent:, etc.). */
export function safeHttpUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

/** Opens a menu URL in the in-app browser (SFSafariViewController / Custom Tabs) or a new tab on web. */
export async function openMenu(url: string): Promise<void> {
  const safe = safeHttpUrl(url);
  if (!safe) {
    console.warn('Refusing to open non-http(s) menu URL:', url);
    return;
  }
  if (isNative()) {
    await Browser.open({ url: safe, toolbarColor: '#0b0f15' });
    return;
  }
  window.open(safe, '_blank', 'noopener,noreferrer');
}
