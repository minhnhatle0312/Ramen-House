import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import type { CurrentUser, SessionResponse } from '@nhatlee/contracts';
import { api, post, setCsrf } from '../../services/api/client';

interface Auth {
  user: CurrentUser | null;
  loading: boolean;
  error: string;
  login: (name: string, password: string, otp?: string) => Promise<CurrentUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  accept: (session: SessionResponse) => void;
}
const Context = createContext<Auth | null>(null);
export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<CurrentUser | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState('');
  function accept(session: SessionResponse) {
    setUser(session.user);
    setCsrf(session.csrfToken);
    setError('');
  }
  async function refresh() {
    try {
      accept(await api<SessionResponse>('/auth/me'));
    } catch (e) {
      setUser(null);
      setCsrf('');
      if ((e as { status?: number }).status !== 401) setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void refresh();
  }, []);
  useEffect(() => {
    try {
      document.documentElement.dataset.theme =
        user?.theme ?? localStorage.getItem('nhatlee-theme') ?? 'system';
    } catch {
      document.documentElement.dataset.theme = user?.theme ?? 'system';
    }
  }, [user]);
  async function login(loginName: string, password: string, otp?: string) {
    const session = await post<SessionResponse>('/auth/login', { loginName, password, otp });
    accept(session);
    return session.user;
  }
  async function logout() {
    await post('/auth/logout', {});
    setUser(null);
    setCsrf('');
  }
  return (
    <Context.Provider value={{ user, loading, error, login, logout, refresh, accept }}>
      {children}
    </Context.Provider>
  );
}
export function useAuth() {
  const value = useContext(Context);
  if (!value) throw new Error('AuthProvider missing');
  return value;
}
