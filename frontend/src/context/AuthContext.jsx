import React, { createContext, useCallback, useEffect, useState } from 'react';
import { authService, USE_MOCK_DATA, userService } from '../services/campusService';
import { SEED_USERS } from '../services/seedData';
import { setCsrfToken, setUnauthorizedHandler } from '../services/api';

export const AuthContext = createContext(null);

/**
 * Browser authentication uses HttpOnly cookies + CSRF double-submit protection.
 * Session is restored on load via GET /api/auth/me without storing tokens in localStorage.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => (USE_MOCK_DATA ? SEED_USERS[0] : null));
  const [authInitializing, setAuthInitializing] = useState(!USE_MOCK_DATA);
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setCsrfToken(null);
      setUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    if (USE_MOCK_DATA) return undefined;
    let active = true;
    authService
      .getMe()
      .then((me) => {
        if (active && me) setUser(me);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setAuthInitializing(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    setAuthLoading(true);
    try {
      const { user: loggedInUser } = await authService.login(credentials);
      setUser(loggedInUser);
      return loggedInUser;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const register = useCallback(async (payload) => {
    setAuthLoading(true);
    try {
      const { user: createdUser } = await authService.register(payload);
      setUser(createdUser);
      return createdUser;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (updates) => {
    if (USE_MOCK_DATA) {
      setUser((prev) => (prev ? { ...prev, ...updates } : prev));
      return updates;
    }
    const updatedUser = await userService.updateProfile(updates);
    setUser(updatedUser);
    return updatedUser;
  }, []);

  const loginAsDemo = useCallback((role = 'student') => {
    if (!USE_MOCK_DATA) return null;
    const demoUser =
      role === 'admin'
        ? SEED_USERS.find((u) => u.role === 'admin')
        : SEED_USERS.find((u) => u.role === 'student');
    setUser(demoUser);
    return demoUser;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'admin',
        authInitializing,
        authLoading,
        login,
        register,
        logout,
        updateProfile,
        loginAsDemo,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
