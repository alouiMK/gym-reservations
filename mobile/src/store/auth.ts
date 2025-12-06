import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import api, { authApi, setAccessToken, setRefreshToken, setUnauthorizedHandler } from '../lib/api';

export type User = {
  id: number;
  email: string;
  name: string;
  role: string;
};

type State = {
  user: User | null;
  loading: boolean;
  hydrated: boolean;
  error?: string;
};

type Actions = {
  hydrate: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
};

export const useAuthStore = create<State & Actions>((set) => ({
  user: null,
  loading: false,
  hydrated: false,
  async hydrate() {
    const [accessToken, refreshToken] = await Promise.all([
      AsyncStorage.getItem('accessToken'),
      AsyncStorage.getItem('refreshToken')
    ]);
    if (accessToken) {
      await setAccessToken(accessToken);
    }
    if (refreshToken) {
      await setRefreshToken(refreshToken);
    }
    if (accessToken) {
      try {
        const { data } = await api.get('/api/me');
        set({ user: data.user });
      } catch {
        await setAccessToken(null);
        await setRefreshToken(null);
      }
    }
    setUnauthorizedHandler(async () => {
      await setAccessToken(null);
      await setRefreshToken(null);
      set({ user: null });
    });
    set({ hydrated: true });
  },
  async signIn(email, password) {
    set({ loading: true, error: undefined });
    try {
      const { user, accessToken, refreshToken } = await authApi.login(email, password);
      await setAccessToken(accessToken);
      await setRefreshToken(refreshToken);
      set({ user });
    } catch (err: any) {
      set({ error: err?.response?.data?.error ?? 'Unable to sign in' });
    } finally {
      set({ loading: false });
    }
  },
  async signUp(name, email, password) {
    set({ loading: true, error: undefined });
    try {
      const { user, accessToken, refreshToken } = await authApi.register(name, email, password);
      await setAccessToken(accessToken);
      await setRefreshToken(refreshToken);
      set({ user });
    } catch (err: any) {
      set({ error: err?.response?.data?.error ?? 'Unable to sign up' });
    } finally {
      set({ loading: false });
    }
  },
  async signOut() {
    await setAccessToken(null);
    await setRefreshToken(null);
    set({ user: null });
  },
  async refreshSession() {
    try {
      const { accessToken, refreshToken } = await authApi.refresh();
      await setAccessToken(accessToken);
      await setRefreshToken(refreshToken);
    } catch {
      await setAccessToken(null);
      await setRefreshToken(null);
      set({ user: null });
    }
  }
}));
