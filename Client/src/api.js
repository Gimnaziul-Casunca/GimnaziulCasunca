// Apelurile către server (același domeniu: /api/...). Tokenul de autentificare se trimite automat.
const KEY = 'gc_session';

// listele din Administrare păstrate în memorie (se golesc la ieșirea din cont)
export const listCache = new Map();

export const session = {
  get() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } },
  set(s) { localStorage.setItem(KEY, JSON.stringify(s)); },
  clear() { localStorage.removeItem(KEY); localStorage.removeItem('token'); localStorage.removeItem('username'); listCache.clear(); },
};

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export async function api(method, path, body) {
  const s = session.get();
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (s?.token) headers.Authorization = `Bearer ${s.token}`;
  let res;
  try {
    res = await fetch('/api' + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, 'Nu există conexiune cu serverul. Verificați internetul.');
  }
  let data = null;
  try { data = await res.json(); } catch { /* fără corp */ }
  if (res.status === 401 && s?.token) {
    session.clear();
    window.dispatchEvent(new Event('gc:logout'));
  }
  if (!res.ok) throw new ApiError(res.status, data?.message || `Eroare ${res.status}`);
  return data;
}

// semestrul 1 și 2 folosesc rute diferite pe server
export const sem = (s, base) => (s === '2' ? `${base}2` : base);
