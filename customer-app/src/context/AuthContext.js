import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api, { setAuthTokenMemory } from '../services/api';
import { clearMemoryCaches, setCachedShipments } from '../services/customerCache';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [storedToken, storedUser] = await Promise.all([
          AsyncStorage.getItem('@zypergo_token'),
          AsyncStorage.getItem('@zypergo_user'),
        ]);
        if (mounted && storedToken && storedUser) {
          const parsed = JSON.parse(storedUser);
          setAuthTokenMemory(storedToken);
          setToken(storedToken);
          setUser(parsed);

          api.get('/bookings/my-shipments')
            .then((res) => {
              if (res.data?.success && Array.isArray(res.data.data)) {
                setCachedShipments(parsed._id || parsed.id || parsed.phone, res.data.data);
              }
            })
            .catch(() => {});
        }
      } catch {}
      if (mounted) setReady(true);
    })();
    return () => { mounted = false; };
  }, []);

  const loginWithSession = async (nextToken, nextUser) => {
    setAuthTokenMemory(nextToken);
    setToken(nextToken);
    setUser(nextUser);
    try {
      await AsyncStorage.setItem('@zypergo_token', nextToken);
      await AsyncStorage.setItem('@zypergo_user', JSON.stringify(nextUser));
    } catch {}
  };

  const updateUser = async (partial) => {
    setUser((prev) => {
      const merged = { ...(prev || {}), ...(partial || {}) };
      AsyncStorage.setItem('@zypergo_user', JSON.stringify(merged)).catch(() => {});
      return merged;
    });
  };

  const refreshProfile = async () => {
    if (!user) return;
    try {
      const uid = user._id || user.id;
      const res = await api.get('/users/profile', { params: { userId: uid, phone: user.phone } });
      if (res.data?.data) {
        await updateUser(res.data.data);
      }
    } catch {}
  };

  const logout = async () => {
    setAuthTokenMemory(null);
    setToken(null);
    setUser(null);
    clearMemoryCaches();
    try {
      await AsyncStorage.multiRemove(['@zypergo_token', '@zypergo_user']);
    } catch {}
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        ready,
        isAuthenticated: Boolean(token && user),
        loginWithSession,
        updateUser,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
