// ============================================================
// EchoDocs AI – API Client
// ============================================================

const API_BASE = '/api';

async function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (options.body instanceof FormData) delete headers['Content-Type'];

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (res.status === 401) {
    clearToken();
    window.location.href = '/login';
    return;
  }
  if (!res.ok) throw new Error(data.error || `Request failed: ${res.status}`);
  return data;
}

// ---- Auth ----
const authAPI = {
  register: (name, email, password) =>
    apiFetch('/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password }) }),

  login: (email, password) =>
    apiFetch('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),

  me: () => apiFetch('/auth/me'),

  updateProfile: (data) =>
    apiFetch('/auth/profile', { method: 'PUT', body: JSON.stringify(data) })
};

// ---- Documents ----
const docsAPI = {
  upload: (file, onProgress) => {
    return new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('document', file);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}/documents/upload`);
      const token = getToken();
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

      if (onProgress) {
        xhr.upload.addEventListener('progress', e => {
          if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
        });
      }

      xhr.addEventListener('load', () => {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) resolve(data);
        else reject(new Error(data.error || 'Upload failed'));
      });
      xhr.addEventListener('error', () => reject(new Error('Network error')));
      xhr.send(formData);
    });
  },

  list: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return apiFetch(`/documents${q ? '?' + q : ''}`);
  },

  get: (id) => apiFetch(`/documents/${id}`),

  status: (id) => apiFetch(`/documents/${id}/status`),

  update: (id, data) =>
    apiFetch(`/documents/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  delete: (id) => apiFetch(`/documents/${id}`, { method: 'DELETE' }),

  translate: (id, targetLanguage) =>
    apiFetch(`/documents/${id}/translate`, { method: 'POST', body: JSON.stringify({ targetLanguage }) }),

  explain: (id, mode) =>
    apiFetch(`/documents/${id}/explain`, { method: 'POST', body: JSON.stringify({ mode }) })
};

// ---- Audio ----
const audioAPI = {
  voices: () => apiFetch('/audio/voices'),

  generate: (docId, options) =>
    apiFetch(`/audio/${docId}/generate`, { method: 'POST', body: JSON.stringify(options) }),

  files: (docId) => apiFetch(`/audio/${docId}/files`),

  delete: (docId, audioId) =>
    apiFetch(`/audio/${docId}/files/${audioId}`, { method: 'DELETE' }),

  trackPlay: (audioId) =>
    apiFetch(`/audio/track/${audioId}`, { method: 'POST' })
};

// ---- Chat ----
const chatAPI = {
  send: (docId, message) =>
    apiFetch(`/chat/${docId}`, { method: 'POST', body: JSON.stringify({ message }) }),

  history: (docId) => apiFetch(`/chat/${docId}/history`),

  clear: (docId) => apiFetch(`/chat/${docId}/history`, { method: 'DELETE' })
};
