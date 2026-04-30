// MeetMind AI — popup.js
const API_BASE = 'http://localhost:3001/api';
const DASHBOARD_URL = 'http://localhost:5173';

let isRecording = false;
let token = null;
let currentMeetId = null;
let timerInterval = null;
let elapsedSeconds = 0;

// ── Init ──────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  token = localStorage.getItem('meetmind_token');
  const role = localStorage.getItem('meetmind_role');
  const storedMeetId = localStorage.getItem('meetmind_meet_id');

  // Get current tab
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const isMeetTab = tab?.url?.includes('meet.google.com/');

  if (!isMeetTab) {
    showView('not-meet-view');
    return;
  }

  // Extract meet ID from tab URL
  const match = tab.url.match(/meet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3})/i);
  currentMeetId = match ? match[1] : storedMeetId;

  if (!token || !currentMeetId) {
    showView('auth-view');
    document.getElementById('auth-meet-id').textContent = currentMeetId || '—';
    setupAuthView();
    return;
  }

  showView('main-view');
  populateMainView(currentMeetId, role);
  checkRecordingStatus();
  loadSpeakers();
});

// ── Auth ──────────────────────────────────────────────────────────────────
function setupAuthView() {
  document.getElementById('auth-btn').addEventListener('click', async () => {
    const name = document.getElementById('auth-name').value.trim();
    if (!name) return alert('Please enter your name');

    try {
      const res = await fetch(`${API_BASE}/auth/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meetId: currentMeetId, displayName: name })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Auth failed');

      token = data.token;
      localStorage.setItem('meetmind_token', token);
      localStorage.setItem('meetmind_role', data.role);
      localStorage.setItem('meetmind_meet_id', currentMeetId);

      showView('main-view');
      populateMainView(currentMeetId, data.role);
      checkRecordingStatus();
    } catch (err) {
      alert(`Error: ${err.message}`);
    }
  });
}

// ── Main View ─────────────────────────────────────────────────────────────
function populateMainView(meetId, role) {
  document.getElementById('display-meet-id').textContent = meetId;
  const rolePill = document.getElementById('display-role');
  rolePill.textContent = role || 'participant';
  rolePill.style.color = role === 'organiser' ? '#4ecdc4' : '#a0a0b8';

  const dashLink = document.getElementById('dashboard-link');
  dashLink.href = `${DASHBOARD_URL}/meeting/${meetId}`;

  // Record button
  document.getElementById('record-btn').addEventListener('click', toggleRecording);

  // Overlay toggle
  document.getElementById('overlay-toggle').addEventListener('change', (e) => {
    chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
      if (tabs[0]) {
        chrome.runtime.sendMessage({ type: 'TOGGLE_OVERLAY', visible: e.target.checked });
      }
    });
  });
}

async function toggleRecording() {
  const btn = document.getElementById('record-btn');
  const btnText = document.getElementById('record-btn-text');
  const btnIcon = document.getElementById('record-btn-icon');
  btn.disabled = true;

  if (!isRecording) {
    const response = await chrome.runtime.sendMessage({
      type: 'START_RECORDING',
      meetingId: currentMeetId,
      token
    });
    if (response?.success) {
      isRecording = true;
      setRecordingUI(true);
    } else {
      alert(`Failed to start: ${response?.error}`);
    }
  } else {
    const response = await chrome.runtime.sendMessage({ type: 'STOP_RECORDING', token });
    if (response?.success) {
      isRecording = false;
      setRecordingUI(false);
    } else {
      alert(`Failed to stop: ${response?.error}`);
    }
  }
  btn.disabled = false;
}

function setRecordingUI(recording) {
  const badge = document.getElementById('status-badge');
  const indicator = document.getElementById('rec-indicator');
  const statusText = document.getElementById('rec-status-text');
  const stats = document.getElementById('rec-stats');
  const btnText = document.getElementById('record-btn-text');
  const btnIcon = document.getElementById('record-btn-icon');
  const btn = document.getElementById('record-btn');

  if (recording) {
    badge.textContent = 'Recording';
    badge.className = 'status-badge recording';
    indicator.className = 'rec-indicator active';
    statusText.textContent = 'Recording…';
    stats.style.display = 'flex';
    btnText.textContent = 'Stop Recording';
    btnIcon.textContent = '⏹';
    btn.className = 'btn btn-stop';
    elapsedSeconds = 0;
    timerInterval = setInterval(tickTimer, 1000);
  } else {
    badge.textContent = 'Processing';
    badge.className = 'status-badge processing';
    indicator.className = 'rec-indicator';
    statusText.textContent = 'Processing audio…';
    btnText.textContent = 'Start Recording';
    btnIcon.textContent = '⏺';
    btn.className = 'btn btn-record';
    if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
  }
}

function tickTimer() {
  elapsedSeconds++;
  document.getElementById('stat-time').textContent = formatTime(elapsedSeconds);
}

function formatTime(s) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

async function checkRecordingStatus() {
  const status = await chrome.runtime.sendMessage({ type: 'GET_STATUS' });
  if (status?.state === 'recording') {
    isRecording = true;
    elapsedSeconds = status.elapsed || 0;
    setRecordingUI(true);
    document.getElementById('stat-time').textContent = formatTime(elapsedSeconds);
    document.getElementById('stat-chunks').textContent = status.chunkCount || 0;
  }
}

async function loadSpeakers() {
  if (!token || !currentMeetId) return;
  try {
    const res = await fetch(`${API_BASE}/meetings/${currentMeetId}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await res.json();
    const list = document.getElementById('speaker-list');
    list.innerHTML = '';
    const speakers = data.speakers || [];
    document.getElementById('stat-speakers').textContent = speakers.length;

    speakers.forEach(sp => {
      const el = document.createElement('div');
      el.className = 'speaker-item';
      el.innerHTML = `
        <div class="speaker-dot ${sp.enrolled ? 'enrolled' : ''}"></div>
        <span>${sp.name}</span>
        ${sp.enrolled ? '<span class="enrolled-check">✓</span>' : ''}
      `;
      list.appendChild(el);
    });

    if (list.children.length === 0) {
      list.innerHTML = '<div class="speaker-item"><span style="color:#666;font-size:12px;">No speakers enrolled yet</span></div>';
    }
  } catch (err) { /* silent fail */ }
}

// ── Background timer updates ──────────────────────────────────────────────
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'TIMER_UPDATE') {
    document.getElementById('stat-time').textContent = formatTime(msg.elapsed || 0);
    document.getElementById('stat-chunks').textContent = msg.chunkCount || 0;
  }
  if (msg.type === 'UNKNOWN_SPEAKER') {
    document.getElementById('unknown-nudge').style.display = 'flex';
  }
});

// ── Helpers ───────────────────────────────────────────────────────────────
function showView(id) {
  ['not-meet-view', 'auth-view', 'main-view'].forEach(v => {
    document.getElementById(v).classList.add('hidden');
  });
  document.getElementById(id).classList.remove('hidden');
}
