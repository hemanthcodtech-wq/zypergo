import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const SERVER_ORIGIN = 'https://zypergo.com';
export const API_BASE_URL = `${SERVER_ORIGIN}/api`;
export const SOCKET_URL = SERVER_ORIGIN;

let memoryToken = null;

export function setAuthTokenMemory(token) {
  memoryToken = token || null;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

api.interceptors.request.use(async (config) => {
  let token = memoryToken;
  if (!token) {
    try {
      token = await AsyncStorage.getItem('@zypergo_rider_token');
      if (token) memoryToken = token;
    } catch {}
  }
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function getImageUrl(path) {
  if (!path) return null;
  const s = String(path).trim();
  if (!s) return null;
  if (s.startsWith('http://') || s.startsWith('https://') || s.startsWith('data:') || s.startsWith('file:')) {
    return s;
  }
  return `${SERVER_ORIGIN}${s.startsWith('/') ? s : `/${s}`}`;
}

export default api;
