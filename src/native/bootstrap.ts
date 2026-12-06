import { App } from '@capacitor/app';
import { SystemBars, SystemBarsStyle } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { isNative } from './platform';

/** Returns true if it consumed the back press (e.g. closed a modal or switched tab). */
type BackHandler = () => boolean;
let backHandler: BackHandler | null = null;

/** Registered by App.tsx, since navigation is tab state rather than browser history. */
export function setBackHandler(fn: BackHandler | null): void {
  backHandler = fn;
}

/** One-time native shell setup. Safe to call on web (no-op). */
export async function bootstrapNative(): Promise<void> {
  if (!isNative()) return;

  // Light status/nav bar content over our dark UI. The WebView is edge-to-edge
  // (viewport-fit=cover); the header and bottom nav pad themselves with env(safe-area-inset-*).
  void SystemBars.setStyle({ style: SystemBarsStyle.Dark }).catch((err) =>
    console.warn('SystemBars setup failed:', err)
  );

  // Android hardware back button.
  void App.addListener('backButton', () => {
    if (backHandler?.()) return;
    void App.exitApp();
  });

  void SplashScreen.hide().catch(() => {});
}
