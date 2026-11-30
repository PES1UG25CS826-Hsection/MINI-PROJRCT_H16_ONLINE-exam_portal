import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, loadSession, saveSession, setUnauthorizedHandler } from './api';
import { navigate } from './router';

const SessionContext = createContext(null);
export const useSession = () => useContext(SessionContext);

export function SessionProvider({ children }) {
  const [session, setSession] = useState(loadSession);
  const [expired, setExpired] = useState(false);

  const signIn = useCallback((data) => {
    const next = { token: data.token || data.accessToken, user: data.user };
    saveSession(next);
    setSession(next);
    setExpired(false);
    navigate('/', { replace: true });
  }, []);

  const signOut = useCallback(async ({ silent } = {}) => {
    if (!silent) await api('/auth/logout', { method: 'POST' }).catch(() => {});
    saveSession(null);
    setSession(null);
    navigate('/', { replace: true });
  }, []);

  const updateUser = useCallback((patch) => {
    setSession((current) => {
      if (!current) return current;
      const next = { ...current, user: { ...current.user, ...patch } };
      saveSession(next);
      return next;
    });
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      saveSession(null);
      setSession(null);
      setExpired(true);
    });
  }, []);

  // Confirm the stored token is still valid when the app opens.
  useEffect(() => {
    if (!session) return;
    api('/auth/me').then((me) => updateUser({ name: me.name, email: me.email, role: me.role, createdAt: me.createdAt })).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <SessionContext.Provider value={{ session, user: session?.user, signIn, signOut, updateUser, expired, clearExpired: () => setExpired(false) }}>
      {children}
    </SessionContext.Provider>
  );
}
