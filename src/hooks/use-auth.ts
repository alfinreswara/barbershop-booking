'use client';

import { useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { User } from '@/types/database';

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  const fetchUser = useCallback(async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setUser(null);
        setLoading(false);
        return;
      }

      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const json = await res.json();
        setUser(json.data);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    // Awaited so the first setState lands after the session lookup rather than
    // synchronously inside the effect (react-hooks/set-state-in-effect).
    void (async () => {
      await fetchUser();
    })();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      void fetchUser();
    });

    return () => subscription.unsubscribe();
  }, [fetchUser, supabase]);

  const signOut = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    await supabase.auth.signOut();
    setUser(null);
  };

  return { user, loading, signOut, refetch: fetchUser };
}
