import { useCallback, useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { supabase } from './supabase';
import { isNative } from '../native/platform';
import { onBeforeSignOut } from '../auth/AuthContext';
import {
  INITIAL_DINER_PROFILE,
  INITIAL_VENUES,
  INITIAL_VISIT_LOGS,
  NEIGHBORHOODS,
} from '../data/initialData';
import type { DinerProfile, NeighborhoodOption, VenueQRCode, VisitLog } from '../types/dining';

export interface UserData {
  profile: DinerProfile;
  venues: VenueQRCode[];
  visitLogs: VisitLog[];
  currentHood: NeighborhoodOption;
}

export type SyncStatus = 'loading' | 'synced' | 'saving' | 'offline';

/** Pre-account localStorage keys (shared by everyone on the device). Imported once, then removed.
 *  They keep the app's former name (PalatePass) on purpose: renaming them would orphan that data. */
const LEGACY_KEYS = {
  venues: 'palatepass_venues',
  profile: 'palatepass_profile',
  visitLogs: 'palatepass_visit_logs',
  currentHood: 'palatepass_current_hood',
} as const;

const cacheKey = (userId: string) => `qrlocs_${userId}_data`;
const SAVE_DEBOUNCE_MS = 800;

/** Per-user caches written before the QRLocs rename (`palatepass_<userId>_data`). Nothing
 *  reads them any more and sign-out no longer clears them, so drop them all on startup.
 *  The pattern doesn't match LEGACY_KEYS, which are still needed for the pre-account import. */
const OLD_CACHE_KEY = /^palatepass_.+_data$/;
function removeOldCaches() {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && OLD_CACHE_KEY.test(key)) localStorage.removeItem(key);
    }
  } catch {
    // Storage unavailable: nothing to clean up.
  }
}
removeOldCaches();

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function seedData(displayName: string | undefined): UserData {
  return {
    profile: displayName ? { ...INITIAL_DINER_PROFILE, name: displayName } : INITIAL_DINER_PROFILE,
    venues: INITIAL_VENUES,
    visitLogs: INITIAL_VISIT_LOGS,
    currentHood: NEIGHBORHOODS[0],
  };
}

/** Data saved on this device before accounts existed, or null if there is none. */
function readLegacyData(): Partial<UserData> | null {
  const legacy: Partial<UserData> = {};
  const venues = readJson<VenueQRCode[]>(LEGACY_KEYS.venues);
  const profile = readJson<DinerProfile>(LEGACY_KEYS.profile);
  const visitLogs = readJson<VisitLog[]>(LEGACY_KEYS.visitLogs);
  const currentHood = readJson<NeighborhoodOption>(LEGACY_KEYS.currentHood);
  if (venues) legacy.venues = venues;
  if (profile) legacy.profile = profile;
  if (visitLogs) legacy.visitLogs = visitLogs;
  if (currentHood) legacy.currentHood = currentHood;
  return Object.keys(legacy).length ? legacy : null;
}

function clearLegacyData() {
  Object.values(LEGACY_KEYS).forEach((k) => localStorage.removeItem(k));
}

interface UserDataRow {
  user_id: string;
  display_name: string | null;
  profile: DinerProfile | null;
  venues: VenueQRCode[] | null;
  visit_logs: VisitLog[] | null;
  current_hood: NeighborhoodOption | null;
}

const toRow = (userId: string, d: UserData): UserDataRow => ({
  user_id: userId,
  display_name: d.profile.name,
  profile: d.profile,
  venues: d.venues,
  visit_logs: d.visitLogs,
  current_hood: d.currentHood,
});

const fromRow = (row: UserDataRow, fallback: UserData): UserData => ({
  profile: row.profile ?? fallback.profile,
  venues: row.venues ?? fallback.venues,
  visitLogs: row.visit_logs ?? fallback.visitLogs,
  currentHood: row.current_hood ?? fallback.currentHood,
});

/**
 * Account-backed app state: loads the user's `user_data` row, keeps a per-user localStorage
 * cache for instant/offline start, and debounce-upserts every change back to Supabase.
 */
export function useUserData(userId: string, displayName?: string) {
  const [data, setData] = useState<UserData>(
    () => readJson<UserData>(cacheKey(userId)) ?? seedData(displayName)
  );
  const [status, setStatus] = useState<SyncStatus>('loading');

  const loadedRef = useRef(false); // true once the server row has been read/created
  const dirtyRef = useRef(false);
  const skipSaveRef = useRef(false); // set when applying server data, so it isn't echoed back
  const dataRef = useRef(data);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  dataRef.current = data;

  const flush = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (!loadedRef.current || !dirtyRef.current) return;
    dirtyRef.current = false;
    setStatus('saving');
    const { error } = await supabase.from('user_data').upsert(toRow(userId, dataRef.current));
    if (error) {
      console.warn('Sync failed, will retry on next change:', error.message);
      dirtyRef.current = true;
      setStatus('offline');
    } else {
      setStatus(dirtyRef.current ? 'saving' : 'synced');
    }
  }, [userId]);

  // Initial load: server row wins; first login creates it from legacy local data or seeds.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: row, error } = await supabase
        .from('user_data')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle<UserDataRow>();
      if (cancelled) return;

      if (error) {
        console.warn('Could not load account data, using local cache:', error.message);
        setStatus('offline');
        return; // stay on cache; loadedRef stays false so we never overwrite the server blindly
      }

      if (row) {
        skipSaveRef.current = true;
        setData((prev) => fromRow(row, prev));
        loadedRef.current = true;
        setStatus('synced');
        return;
      }

      const legacy = readLegacyData();
      const initial: UserData = { ...seedData(displayName), ...legacy };
      if (displayName && !legacy?.profile) initial.profile = { ...initial.profile, name: displayName };
      const { error: insertError } = await supabase.from('user_data').insert(toRow(userId, initial));
      if (cancelled) return;
      if (insertError) {
        console.warn('Could not create account data:', insertError.message);
        setStatus('offline');
        return;
      }
      clearLegacyData();
      skipSaveRef.current = true;
      setData(initial);
      loadedRef.current = true;
      setStatus('synced');
    })();
    return () => {
      cancelled = true;
    };
    // displayName only matters for the first-login seed; don't refetch when it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // Cache locally on every change, and schedule a server save once loaded.
  useEffect(() => {
    localStorage.setItem(cacheKey(userId), JSON.stringify(data));
    if (!loadedRef.current) return;
    if (skipSaveRef.current) {
      skipSaveRef.current = false;
      return;
    }
    dirtyRef.current = true;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => void flush(), SAVE_DEBOUNCE_MS);
  }, [data, userId, flush]);

  // Flush when the app is backgrounded / tab hidden.
  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === 'hidden') void flush();
    };
    document.addEventListener('visibilitychange', onHidden);
    let removeNative: (() => void) | undefined;
    if (isNative()) {
      const handle = CapApp.addListener('appStateChange', ({ isActive }) => {
        if (!isActive) void flush();
      });
      removeNative = () => void handle.then((h) => h.remove());
    }
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      removeNative?.();
    };
  }, [flush]);

  // Before sign-out: push pending changes, then drop this user's cache from the device.
  useEffect(
    () =>
      onBeforeSignOut(async ({ accountDeleted }) => {
        if (!accountDeleted) await flush();
        if (timerRef.current) clearTimeout(timerRef.current);
        loadedRef.current = false;
        dirtyRef.current = false;
        localStorage.removeItem(cacheKey(userId));
      }),
    [flush, userId]
  );

  const setVenues = useCallback(
    (u: VenueQRCode[] | ((p: VenueQRCode[]) => VenueQRCode[])) =>
      setData((d) => ({ ...d, venues: typeof u === 'function' ? u(d.venues) : u })),
    []
  );
  const setUserProfile = useCallback(
    (u: DinerProfile | ((p: DinerProfile) => DinerProfile)) =>
      setData((d) => ({ ...d, profile: typeof u === 'function' ? u(d.profile) : u })),
    []
  );
  const setVisitLogs = useCallback(
    (u: VisitLog[] | ((p: VisitLog[]) => VisitLog[])) =>
      setData((d) => ({ ...d, visitLogs: typeof u === 'function' ? u(d.visitLogs) : u })),
    []
  );
  const setCurrentNeighborhood = useCallback(
    (hood: NeighborhoodOption) => setData((d) => ({ ...d, currentHood: hood })),
    []
  );

  return {
    venues: data.venues,
    userProfile: data.profile,
    visitLogs: data.visitLogs,
    currentNeighborhood: data.currentHood,
    setVenues,
    setUserProfile,
    setVisitLogs,
    setCurrentNeighborhood,
    status,
  };
}
