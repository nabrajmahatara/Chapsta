const API_BASE = '/api';

export function getToken() {
  return localStorage.getItem('chapsta_token');
}

export function setToken(token) {
  if (token) {
    localStorage.setItem('chapsta_token', token);
  } else {
    localStorage.removeItem('chapsta_token');
  }
}

export async function apiFetch(path, options = {}) {
  const token = getToken();
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}
