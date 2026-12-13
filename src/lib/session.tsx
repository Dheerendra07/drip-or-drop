import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { api } from './index';
import type { Profile } from './types';

interface SessionCtx {
  /** undefined while loading */
  userId: string | null | undefined;
  profile: Profile | null;
  refreshProfile: () => Promise<void>;
  setProfile: (p: Profile | null) => void;
}

const Ctx = createContext<SessionCtx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [profile, setProfile] = useState<Profile | null>(null);

  const refreshProfile = useCallback(async () => {
    try { setProfile(await api.getProfile()); } catch { /* offline: keep last */ }
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const id = await api.getUserId();
      if (!alive) return;
      if (id) await refreshProfile();
      setUserId(id);
    })();
    const off = api.onAuthChange(async (id) => {
      if (id) await refreshProfile(); else setProfile(null);
      setUserId(id);
    });
    return () => { alive = false; off(); };
  }, [refreshProfile]);

  return <Ctx.Provider value={{ userId, profile, refreshProfile, setProfile }}>{children}</Ctx.Provider>;
}

export function useSession(): SessionCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession outside SessionProvider');
  return v;
}
