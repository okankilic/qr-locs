import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import type { AppRole } from '../types/dining';

/** The signed-in user's staff role (RLS lets each user read only their own row). */
export function useMyRole(userId: string | undefined): AppRole | null {
  const [role, setRole] = useState<AppRole | null>(null);

  useEffect(() => {
    if (!userId) {
      setRole(null);
      return;
    }
    let active = true;
    supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        setRole(error ? null : ((data?.role as AppRole | undefined) ?? 'user'));
      });
    return () => {
      active = false;
    };
  }, [userId]);

  return role;
}
