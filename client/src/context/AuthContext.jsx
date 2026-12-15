import { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, getToken, setToken } from '../api/client';

const AuthContext = createContext(null);
const USER_CACHE_KEY = 'chapsta_user';

function getCachedUser() {
  try {
    const raw = localStorage.getItem(USER_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function setCachedUser(u) {
  try {
    if (u) localStorage.setItem(USER_CACHE_KEY, JSON.stringify(u));
    else localStorage.removeItem(USER_CACHE_KEY);
  } catch {
    // ignore
  }
}

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(getCachedUser);
  const [loading, setLoading] = useState(() => Boolean(getToken()) && !getCachedUser());

  function setUser(next) {
    setUserState((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      setCachedUser(resolved);
      return resolved;
    });
  }

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', user?.appTheme || 'midnight');
  }, [user?.appTheme]);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setCachedUser(null);
      setUserState(null);
      setLoading(false);
      return;
    }

    // If offline, stay signed in with cached user so Offline Bluetooth Chat works
    if (!navigator.onLine) {
      setLoading(false);
      return;
    }

    apiFetch('/auth/me')
      .then((data) => setUser(data.user))
      .catch((err) => {
        // Only log out on explicit 401/invalid token, never on offline network errors
        if (err.message?.includes('401') || err.message?.toLowerCase().includes('token')) {
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(identifier, password) {
    const data = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }

  async function register({ username, email, password, displayName }) {
    const data = await apiFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, email, password, displayName }),
    });
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }

  function logout() {
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
