import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authService } from '../services/api.js';
import { TOKEN_KEY } from '../services/http.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));

  const logout = useCallback(() => { localStorage.removeItem(TOKEN_KEY); setUser(null); }, []);
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return undefined;
    let live = true;
    authService.me().then((d) => live && setUser(d.user)).catch(() => live && logout()).finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [logout]);
  useEffect(() => { window.addEventListener('linklens:unauthorized', logout); return () => window.removeEventListener('linklens:unauthorized', logout); }, [logout]);

  const value = useMemo(() => ({
    user, loading, logout, setUser,
    async login(body) { const d = await authService.login(body); localStorage.setItem(TOKEN_KEY, d.token); setUser(d.user); },
    async register(body) { const d = await authService.register(body); localStorage.setItem(TOKEN_KEY, d.token); setUser(d.user); },
  }), [user, loading, logout]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
