import axios from 'axios';

export const TOKEN_KEY = 'linklens.token';
export const http = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api', timeout: 45000 });

http.interceptors.request.use((config) => {
  try {
    const t = localStorage.getItem(TOKEN_KEY);
    if (t) config.headers.Authorization = `Bearer ${t}`;
  } catch { /* storage unavailable */ }
  return config;
});
http.interceptors.response.use((r) => r, (err) => {
  if (err.response?.status === 401 && !err.config?.url?.includes('/auth/login')) window.dispatchEvent(new Event('linklens:unauthorized'));
  return Promise.reject(err);
});

/** Normalises any thrown value into { message, code, details, status, network }. */
export function toApiError(err) {
  if (err?.response) {
    const e = err.response.data?.error;
    return { message: e?.message || `The server answered with an error (HTTP ${err.response.status}).`, code: e?.code || 'ERROR', details: e?.details, status: err.response.status };
  }
  if (err?.code === 'ECONNABORTED') return { message: 'The server took too long to respond. The investigation may not have completed; try again.', code: 'TIMEOUT', network: true };
  return { message: 'Cannot reach the LinkLens API. Check that the backend is running and VITE_API_URL is correct.', code: 'NETWORK', network: true };
}
