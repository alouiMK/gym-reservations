import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const baseURL = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:4000';

const api = axios.create({
  baseURL
});

let cachedAccessToken: string | null = null;
let onUnauthorized: (() => Promise<void> | void) | null = null;

export const setUnauthorizedHandler = (handler: (() => Promise<void> | void) | null) => {
  onUnauthorized = handler;
};

export const setAccessToken = async (token: string | null) => {
  cachedAccessToken = token;
  if (token) {
    await AsyncStorage.setItem('accessToken', token);
  } else {
    await AsyncStorage.removeItem('accessToken');
  }
};

export const setRefreshToken = async (token: string | null) => {
  if (token) {
    await AsyncStorage.setItem('refreshToken', token);
  } else {
    await AsyncStorage.removeItem('refreshToken');
  }
};

api.interceptors.request.use(async (config) => {
  if (!cachedAccessToken) {
    cachedAccessToken = await AsyncStorage.getItem('accessToken');
  }
  if (cachedAccessToken) {
    config.headers = {
      ...config.headers,
      Authorization: `Bearer ${cachedAccessToken}`
    };
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error?.response?.status;
    if (status === 401 && onUnauthorized) {
      await onUnauthorized();
    }
    const message =
      error?.response?.data?.error ||
      error?.response?.data?.message ||
      error?.message ||
      'Request failed';
    return Promise.reject(Object.assign(error, { message }));
  }
);

export const authApi = {
  async login(email: string, password: string) {
    const { data } = await api.post('/api/auth/login', { email, password });
    return data;
  },
  async register(name: string, email: string, password: string) {
    const { data } = await api.post('/api/auth/register', { name, email, password });
    return data;
  },
  async refresh() {
    const refreshToken = await AsyncStorage.getItem('refreshToken');
    if (!refreshToken) throw new Error('No refresh token');
    const { data } = await api.post('/api/auth/refresh', { refreshToken });
    return data;
  }
};

export default api;
