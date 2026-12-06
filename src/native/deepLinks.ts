import { App } from '@capacitor/app';
import { isNative } from './platform';

/** Custom URL scheme registered in AndroidManifest.xml and ios/App/App/Info.plist. */
export const NATIVE_AUTH_CALLBACK = 'com.okankilic.qrlocs://auth-callback';

/**
 * Where Supabase should send the user after they click an email link.
 * Must also be listed under Authentication → URL Configuration → Redirect URLs.
 */
export function authRedirectUrl(): string {
  return isNative() ? NATIVE_AUTH_CALLBACK : `${window.location.origin}/`;
}

/**
 * Calls `handler` with every URL the app is opened with that may carry an auth result.
 * Native: deep links (warm via appUrlOpen, cold via getLaunchUrl). Web: the current URL, once.
 * Returns an unsubscribe function.
 */
export function onAuthCallbackUrl(handler: (url: string) => void): () => void {
  if (!isNative()) {
    handler(window.location.href);
    return () => {};
  }

  // iOS can report the launch URL through both getLaunchUrl and appUrlOpen.
  const seen = new Set<string>();
  const deliver = (url: string | undefined) => {
    if (!url || seen.has(url) || !url.startsWith(NATIVE_AUTH_CALLBACK)) return;
    seen.add(url);
    handler(url);
  };

  let removed = false;
  const listener = App.addListener('appUrlOpen', ({ url }) => deliver(url));
  void App.getLaunchUrl()
    .then((launch) => {
      if (!removed) deliver(launch?.url);
    })
    .catch(() => {});

  return () => {
    removed = true;
    void listener.then((l) => l.remove());
  };
}
