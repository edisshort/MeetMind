// MeetMind AI — background.js (Service Worker, MV3)
const API_BASE = 'http://localhost:3001/api';

let mediaRecorder = null;
let audioStream = null;
let chunkIndex = 0;
let recordingStartTime = null;
let currentMeetingId = null;
let chunkCount = 0;
let recordingTimer = null;
let wsConnection = null;

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({ recordingState: 'idle', chunkCount: 0 });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case 'START_RECORDING':
      startRecording(message.meetingId, message.token)
        .then(() => sendResponse({ success: true }))
        .catch(err => sendResponse({ success: false, error: err.message }));
      return true;
    case 'STOP_RECORDING':
      stopRecording(message.token)
        .then(() => sendResponse({ success: true }))
        .catch(err => sendResponse({ success: false, error: err.message }));
      return true;
    case 'GET_STATUS':
      getStatus().then(status => sendResponse(status));
      return true;
    case 'TOGGLE_OVERLAY':
      toggleOverlay(sender.tab?.id, message.visible);
      sendResponse({ success: true });
      break;
    case 'CONNECT_WS':
      connectWebSocket(message.meetingId, message.token);
      sendResponse({ success: true });
      break;
  }
});

async function startRecording(meetingId, token) {
  if (mediaRecorder && mediaRecorder.state === 'recording') throw new Error('Already recording');
  currentMeetingId = meetingId;
  chunkIndex = 0; chunkCount = 0;
  recordingStartTime = Date.now();

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) throw new Error('No active tab found');

  audioStream = await new Promise((resolve, reject) => {
    chrome.tabCapture.capture({ audio: true, video: false }, stream => {
      if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
      else resolve(stream);
    });
  });

  mediaRecorder = new MediaRecorder(audioStream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 128000 });
  mediaRecorder.ondataavailable = async (event) => {
    if (event.data && event.data.size > 0) await uploadChunk(event.data, token);
  };
  mediaRecorder.onerror = (err) => console.error('[MeetMind] MediaRecorder error:', err);
  mediaRecorder.start(30000);

  await chrome.storage.local.set({ recordingState: 'recording', meetingId, recordingStartTime, chunkCount: 0 });
  connectWebSocket(meetingId, token);
  recordingTimer = setInterval(updateTimer, 1000);
}

async function stopRecording(token) {
  if (!mediaRecorder || mediaRecorder.state === 'inactive') throw new Error('Not recording');
  if (recordingTimer) { clearInterval(recordingTimer); recordingTimer = null; }

  await new Promise(resolve => { mediaRecorder.onstop = resolve; mediaRecorder.stop(); });
  if (audioStream) { audioStream.getTracks().forEach(t => t.stop()); audioStream = null; }

  try {
    await fetch(`${API_BASE}/audio/finalise`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ meetingId: currentMeetingId })
    });
  } catch (err) { console.error('[MeetMind] Finalise error:', err); }

  if (wsConnection) { wsConnection.close(); wsConnection = null; }
  await chrome.storage.local.set({ recordingState: 'idle', chunkCount });
}

async function uploadChunk(blob, token) {
  const formData = new FormData();
  formData.append('audio', blob, `chunk_${chunkIndex}.webm`);
  formData.append('meetingId', currentMeetingId);
  formData.append('chunkIndex', String(chunkIndex));
  formData.append('timestamp', String(Date.now()));

  try {
    const res = await fetch(`${API_BASE}/audio/chunk`, {
      method: 'POST', headers: { 'Authorization': `Bearer ${token}` }, body: formData
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    chunkIndex++; chunkCount++;
    await chrome.storage.local.set({ chunkCount });
  } catch (err) { console.error(`[MeetMind] Chunk upload error:`, err); }
}

function connectWebSocket(meetingId, token) {
  if (wsConnection) wsConnection.close();
  const wsUrl = `ws://localhost:3001/ws?token=${encodeURIComponent(token)}&meetingId=${meetingId}`;
  wsConnection = new WebSocket(wsUrl);

  wsConnection.onopen = () => console.log('[MeetMind] WS connected');
  wsConnection.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      chrome.tabs.query({ url: 'https://meet.google.com/*' }, tabs => {
        tabs.forEach(tab => chrome.tabs.sendMessage(tab.id, { type: 'WS_MESSAGE', data }).catch(() => {}));
      });
      if (data.type === 'STATUS_UPDATE' && data.status === 'published') {
        chrome.notifications.create({ type: 'basic', iconUrl: 'icons/icon128.png', title: 'MeetMind AI — Ready!', message: 'AI summary and todos are ready for your meeting.' });
      }
      if (data.type === 'UNKNOWN_SPEAKER') {
        chrome.notifications.create({ type: 'basic', iconUrl: 'icons/icon128.png', title: 'MeetMind — Unknown Speaker', message: '1 unknown speaker detected. Ask them to enroll.' });
      }
    } catch (err) { console.error('[MeetMind] WS parse error:', err); }
  };
  wsConnection.onclose = () => {
    chrome.storage.local.get('recordingState', ({ recordingState }) => {
      if (recordingState === 'recording') setTimeout(() => connectWebSocket(meetingId, token), 3000);
    });
  };
}

async function getStatus() {
  const data = await chrome.storage.local.get(['recordingState', 'meetingId', 'recordingStartTime', 'chunkCount']);
  let elapsed = 0;
  if (data.recordingStartTime && data.recordingState === 'recording') {
    elapsed = Math.floor((Date.now() - data.recordingStartTime) / 1000);
  }
  return { state: data.recordingState || 'idle', meetingId: data.meetingId || null, elapsed, chunkCount: data.chunkCount || 0 };
}

async function updateTimer() {
  const status = await getStatus();
  chrome.runtime.sendMessage({ type: 'TIMER_UPDATE', ...status }).catch(() => {});
}

function toggleOverlay(tabId, visible) {
  if (!tabId) return;
  chrome.tabs.sendMessage(tabId, { type: 'TOGGLE_OVERLAY', visible }).catch(() => {});
}
