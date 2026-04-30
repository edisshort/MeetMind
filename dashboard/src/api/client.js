// MeetMind AI — api/client.js
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

function getToken() {
  return localStorage.getItem('meetmind_token');
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...options.headers
  };

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401) {
    localStorage.removeItem('meetmind_token');
    localStorage.removeItem('meetmind_role');
    window.location.href = '/';
    return;
  }

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export const api = {
  // Auth
  session: (meetId, displayName) =>
    request('/api/auth/session', { method: 'POST', body: JSON.stringify({ meetId, displayName }) }),

  // Meetings
  getMeeting: (meetId) => request(`/api/meetings/${meetId}`),
  getMeetings: () => request('/api/meetings'),

  // Transcripts
  getTranscripts: (meetId) => request(`/api/transcripts/${meetId}`),
  reassignSegment: (segmentId, speakerName) =>
    request(`/api/transcripts/segment/${segmentId}`, { method: 'PATCH', body: JSON.stringify({ speakerName }) }),

  // Summaries
  getSummary: (meetId) => request(`/api/summaries/${meetId}`),
  updateSummary: (meetId, updates) =>
    request(`/api/summaries/${meetId}`, { method: 'PATCH', body: JSON.stringify(updates) }),
  publishSummary: (meetId) =>
    request(`/api/summaries/${meetId}/publish`, { method: 'POST' }),

  // Todos
  getTodos: (meetId) => request(`/api/todos/${meetId}`),
  createTodo: (meetId, todo) =>
    request(`/api/todos/${meetId}`, { method: 'POST', body: JSON.stringify(todo) }),
  updateTodo: (todoId, updates) =>
    request(`/api/todos/${todoId}`, { method: 'PATCH', body: JSON.stringify(updates) }),
  deleteTodo: (todoId) =>
    request(`/api/todos/${todoId}`, { method: 'DELETE' }),

  // Analytics
  getAnalytics: (meetId) => request(`/api/analytics/${meetId}`),

  // Speakers
  getSpeakers: (meetId) => request(`/api/speakers/${meetId}`),

  // Export
  export: (meetId, format, opts = {}) =>
    request(`/api/export/${meetId}`, { method: 'POST', body: JSON.stringify({ format, ...opts }) }),

  // WebSocket URL helper
  wsUrl: (meetId) => {
    const token = getToken();
    const wsBase = API_BASE.replace('http', 'ws');
    return `${wsBase}/ws?token=${encodeURIComponent(token)}&meetingId=${meetId}`;
  }
};

export default api;
