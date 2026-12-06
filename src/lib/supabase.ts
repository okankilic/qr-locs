import { createClient, type SupportedStorage } from '@supabase/supabase-js';
import { Preferences } from '@capacitor/preferences';
import { isNative } from '../native/platform';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';

/** False when VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY were not set at build time. */
export const supabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/**
 * Native: keep the auth session in @capacitor/preferences (UserDefaults / SharedPreferences),
 * which survives iOS evicting WebView localStorage. Web: plain localStorage.
 */
const nativeStorage: SupportedStorage = {
  getItem: async (key) => (await Preferences.get({ key })).value,
  setItem: async (key, value) => {
    await Preferences.set({ key, value });
  },
  removeItem: async (key) => {
    await Preferences.remove({ key });
  },
};

// Placeholder values keep createClient from throwing when unconfigured; the auth gate
// shows a configuration message instead of ever using this client in that case.
export const supabase = createClient(
  SUPABASE_URL || 'http://localhost.invalid',
  SUPABASE_ANON_KEY || 'unconfigured',
  {
    auth: {
      storage: isNative() ? nativeStorage : window.localStorage,
      persistSession: true,
      autoRefreshToken: true,
      // PKCE: email links come back with a one-time ?code= that only this device can redeem
      // (the verifier stays in local storage), so forged or intercepted links can't sign anyone in.
      // The app handles the callback itself (src/auth/AuthContext.tsx) so web and native share one path.
      flowType: 'pkce',
      detectSessionInUrl: false,
    },
  }
);
