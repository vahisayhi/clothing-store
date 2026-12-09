import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { isCanceled, setUnauthorizedHandler } from '../services/api.js';
import * as authService from '../services/auth.service.js';

const AuthContext = createContext(null);
const GUEST = { status: 'guest', user: null, error: null };

export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', user: null, error: null });

  const loadUser = useCallback(async (signal) => {
    try {
      const { data } = await authService.getCurrentUser(signal);
      setState({ status: 'authenticated', user: data.user, error: null });
    } catch (error) {
      if (isCanceled(error)) return;
      setState(error.status === 401 ? GUEST : { status: 'error', user: null, error });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadUser(controller.signal);
    return () => controller.abort();
  }, [loadUser]);

  useEffect(() => {
    setUnauthorizedHandler(() => setState(GUEST));
    return () => setUnauthorizedHandler(null);
  }, []);

  const retry = useCallback(() => {
    setState({ status: 'loading', user: null, error: null });
    loadUser();
  }, [loadUser]);

  const login = useCallback(async (email, password) => {
    const { data } = await authService.login(email, password);
    setState({ status: 'authenticated', user: data.user, error: null });
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const { data } = await authService.register(payload);
    setState({ status: 'authenticated', user: data.user, error: null });
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch (error) {
      if (error.status !== 401) throw error;
    }
    setState(GUEST);
  }, []);

  const updateUser = useCallback((user) => {
    setState((current) => (current.status === 'authenticated' ? { ...current, user } : current));
  }, []);

  const value = useMemo(
    () => ({
      ...state,
      isAuthenticated: state.status === 'authenticated',
      isAdmin: state.user?.role === 'ADMIN',
      login,
      register,
      logout,
      retry,
      updateUser,
    }),
    [state, login, register, logout, retry, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>.');
  return context;
}