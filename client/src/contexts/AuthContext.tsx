import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { setAccessToken } from '@/api/axiosClient';
import { useIdleTimeout } from '@/hooks/useIdleTimeout';
import { authService, RegisterPatientPayload } from '@/services/auth.service';
import { AuthUser } from '@/types/auth.types';
import { useToast } from './ToastContext';

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  login: (identifier: string, password: string) => Promise<AuthUser>;
  registerPatient: (payload: RegisterPatientPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  refreshUser: () => Promise<void>;
  hasPermission: (permission: string | string[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const IDLE_MINUTES = Number(import.meta.env.VITE_IDLE_TIMEOUT_MINUTES) || 30;

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const toast = useToast();

  // Attempt silent session restore via HTTP-only refresh cookie on initial load
  useEffect(() => {
    let active = true;
    const bootstrapSession = async () => {
      try {
        const res = await authService.refresh();
        if (!active) return;
        setAccessToken(res.accessToken);
        setUser(res.user);
      } catch {
        if (!active) return;
        setAccessToken(null);
        setUser(null);
      } finally {
        if (active) setIsInitializing(false);
      }
    };
    void bootstrapSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (identifier: string, password: string): Promise<AuthUser> => {
    const res = await authService.login(identifier, password);
    setAccessToken(res.accessToken);
    setUser(res.user);
    return res.user;
  }, []);

  const registerPatient = useCallback(async (payload: RegisterPatientPayload): Promise<AuthUser> => {
    const res = await authService.registerPatient(payload);
    setAccessToken(res.accessToken);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // Clear local session regardless of server cookie state
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  const logoutAll = useCallback(async () => {
    try {
      await authService.logoutAll();
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const fresh = await authService.getMe();
    setUser(fresh);
  }, []);

  const handleIdleTimeout = useCallback(() => {
    void logout();
    toast.info('Session Timed Out', 'You were automatically signed out due to inactivity.');
  }, [logout, toast]);

  useIdleTimeout(Boolean(user), IDLE_MINUTES, handleIdleTimeout);

  const permissionSet = useMemo(() => new Set(user?.permissions ?? []), [user]);

  const hasPermission = useCallback(
    (required: string | string[]) => {
      if (!user) return false;
      const list = Array.isArray(required) ? required : [required];
      return list.some((perm) => permissionSet.has(perm));
    },
    [permissionSet, user]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isInitializing,
      login,
      registerPatient,
      logout,
      logoutAll,
      refreshUser,
      hasPermission
    }),
    [user, isInitializing, login, registerPatient, logout, logoutAll, refreshUser, hasPermission]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
