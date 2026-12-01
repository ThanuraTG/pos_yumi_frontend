import { create } from 'zustand';
import { User } from '../types';
import { ENV } from '../config/env';

interface AuthStore {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  setAuth: (user: User, accessToken: string, refreshToken?: string) => void;
  setAccessToken: (accessToken: string, refreshToken?: string) => void;
  logout: () => void;
}

const getInitialUser = (): User | null => {
  try {
    const raw = localStorage.getItem('auth_user');
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.error('Failed to parse auth_user from localStorage', e);
    localStorage.removeItem('auth_user');
    return null;
  }
};

export const useAuthStore = create<AuthStore>((set) => ({
  user: getInitialUser(),
  accessToken: localStorage.getItem('auth_token') || null,
  refreshToken: localStorage.getItem('auth_refresh_token') || null,
  isAuthenticated: !!localStorage.getItem('auth_token'),

  setAuth: (user, accessToken, refreshToken) => {
    localStorage.setItem('auth_user', JSON.stringify(user));
    localStorage.setItem('auth_token', accessToken);
    if (refreshToken) {
      localStorage.setItem('auth_refresh_token', refreshToken);
    }
    set({
      user,
      accessToken,
      refreshToken: refreshToken || localStorage.getItem('auth_refresh_token'),
      isAuthenticated: true
    });
  },

  setAccessToken: (accessToken, refreshToken) => {
    localStorage.setItem('auth_token', accessToken);
    if (refreshToken) {
      localStorage.setItem('auth_refresh_token', refreshToken);
    }
    set((state) => ({
      accessToken,
      refreshToken: refreshToken || state.refreshToken || localStorage.getItem('auth_refresh_token'),
      isAuthenticated: true
    }));
  },

  logout: () => {
    const currentRefreshToken = localStorage.getItem('auth_refresh_token');
    const currentAccessToken = localStorage.getItem('auth_token');
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (currentAccessToken) {
        headers.Authorization = `Bearer ${currentAccessToken}`;
      }
      fetch(`${ENV.API_BASE_URL}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify(currentRefreshToken ? { refreshToken: currentRefreshToken } : {})
      }).catch(() => {});
    } catch {
      // ignore network error on logout
    }
    localStorage.removeItem('auth_user');
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_refresh_token');
    set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false });
  }
}));

