import { KeychainAccess, SecureStorage } from '@aparajita/capacitor-secure-storage';
import { Preferences } from '@capacitor/preferences';
import type { SupportedStorage } from '@supabase/supabase-js';

/**
 * Supabase auth storage for the native apps: iOS Keychain / Android Keystore-encrypted storage.
 * Items are device-only (not synced to iCloud, not restored onto another device).
 *
 * Sessions saved by earlier builds in plain @capacitor/preferences are moved over on first
 * read and then deleted, so updating the app doesn't sign anyone out.
 */
let ready: Promise<void> | null = null;
function init(): Promise<void> {
  ready ??= (async () => {
    await SecureStorage.setKeyPrefix('palatepass_');
    await SecureStorage.setSynchronize(false);
    await SecureStorage.setDefaultKeychainAccess(KeychainAccess.afterFirstUnlockThisDeviceOnly);
  })();
  return ready;
}

export const secureAuthStorage: SupportedStorage = {
  async getItem(key) {
    await init();
    const value = await SecureStorage.getItem(key);
    if (value !== null) return value;

    // One-time migration from the old plaintext store.
    const legacy = (await Preferences.get({ key })).value;
    if (legacy === null) return null;
    await SecureStorage.setItem(key, legacy);
    await Preferences.remove({ key });
    return legacy;
  },
  async setItem(key, value) {
    await init();
    await SecureStorage.setItem(key, value);
  },
  async removeItem(key) {
    await init();
    await SecureStorage.removeItem(key);
    await Preferences.remove({ key }).catch(() => {});
  },
};
