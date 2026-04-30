// MeetMind AI — content.js
// Injected into https://meet.google.com/*

(function () {
  'use strict';

  const API_BASE = 'http://localhost:3001/api';
  let meetId = null;
  let overlayInjected = false;
  let overlayVisible = true;
  let participantSyncInterval = null;
  let enrollModalInjected = false;

  // ── Extract Meet ID from URL ───────────────────────────────────────────────
  function extractMeetId() {
    const match = window.location.pathname.match(/\/([a-z]{3}-[a-z]{4}-[a-z]{3})/i);
    return match ? match[1] : null;
  }

  // ── Watch for meeting join ────────────────────────────────────────────────
  function watchForJoin() {
    const observer = new MutationObserver(() => {
      // Google Meet marks an active call with this data attribute
      const inCall = document.querySelector('[data-call-ended="false"]') ||
                     document.querySelector('[jsname="r4nke"]') ||
                     document.querySelector('.crqnQb'); // bottom bar

      if (inCall && meetId) {
        observer.disconnect();
        onMeetingJoined();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    // Also check immediately
    setTimeout(() => {
      const inCall = document.querySelector('[data-call-ended="false"]') ||
                     document.querySelector('[jsname="r4nke"]');
      if (inCall && meetId) onMeetingJoined();
    }, 3000);
  }

  // ── Called once user is in the meeting ────────────────────────────────────
  async function onMeetingJoined() {
    console.log('[MeetMind] Joined meeting:', meetId);

    // Check if already enrolled for this meeting
    const enrolled = await isEnrolled(meetId);
    if (!enrolled) {
      setTimeout(() => injectEnrollModal(), 2000);
    }

    // Inject live caption overlay
    injectOverlay();

    // Start syncing participant list every 10s
    participantSyncInterval = setInterval(syncParticipants, 10000);
    syncParticipants();
  }

  // ── Enrollment check ──────────────────────────────────────────────────────
  function isEnrolled(meetingId) {
    return new Promise(resolve => {
      chrome.storage.local.get(`enrolled_${meetingId}`, data => {
        resolve(!!data[`enrolled_${meetingId}`]);
      });
    });
  }

  // ── Enroll Modal ──────────────────────────────────────────────────────────
  function injectEnrollModal() {
    if (enrollModalInjected) return;
    enrollModalInjected = true;

    const container = document.createElement('div');
    container.id = 'meetmind-enroll-modal';
    container.style.cssText = `
      position: fixed; top: 0; left: 0; width: 100%; height: 100%;
      background: rgba(0,0,0,0.75); z-index: 99999;
      display: flex; align-items: center; justify-content: center;
      font-family: 'Google Sans', sans-serif;
    `;

    container.innerHTML = `
      <div style="background:#1e1e2e;border-radius:16px;padding:32px;width:440px;max-width:90vw;
                  box-shadow:0 24px 64px rgba(0,0,0,0.5);color:#fff;position:relative;">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px;">
          <div style="width:36px;height:36px;background:linear-gradient(135deg,#6c63ff,#4ecdc4);
                      border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:18px;">🧠</div>
          <h2 style="margin:0;font-size:20px;font-weight:700;letter-spacing:-0.3px;">MeetMind AI</h2>
        </div>
        <p style="color:#a0a0b8;font-size:13px;margin-bottom:24px;">Voice enrollment for speaker identification</p>

        <!-- Step Indicator -->
        <div style="display:flex;gap:8px;margin-bottom:24px;" id="mm-steps">
          <div class="mm-step mm-step-active" data-step="1" style="flex:1;height:4px;background:#6c63ff;border-radius:2px;"></div>
          <div class="mm-step" data-step="2" style="flex:1;height:4px;background:#333;border-radius:2px;"></div>
        </div>

        <!-- Step 1: Name -->
        <div id="mm-step1">
          <label style="font-size:13px;color:#a0a0b8;display:block;margin-bottom:8px;">Your display name</label>
          <input id="mm-name-input" type="text" placeholder="Enter your name"
            style="width:100%;padding:12px 16px;background:#2a2a3e;border:1px solid #444;border-radius:10px;
                   color:#fff;font-size:15px;outline:none;box-sizing:border-box;margin-bottom:20px;" />
          <button id="mm-next-btn" style="width:100%;padding:13px;background:linear-gradient(135deg,#6c63ff,#4ecdc4);
                  border:none;border-radius:10px;color:#fff;font-size:15px;font-weight:600;cursor:pointer;">
            Next →
          </button>
        </div>

        <!-- Step 2: Voice Recording -->
        <div id="mm-step2" style="display:none;">
          <p style="color:#a0a0b8;font-size:14px;text-align:center;margin-bottom:16px;">
            Speak naturally for <strong style="color:#fff;">10 seconds</strong> so we can learn your voice.
          </p>
          <canvas id="mm-waveform" width="380" height="80"
            style="width:100%;height:80px;background:#0d0d1a;border-radius:10px;margin-bottom:16px;"></canvas>
          <div id="mm-countdown" style="text-align:center;font-size:40px;font-weight:700;color:#6c63ff;
                                        margin-bottom:16px;display:none;">10</div>
          <button id="mm-record-btn" style="width:100%;padding:13px;background:#6c63ff;
                  border:none;border-radius:10px;color:#fff;font-size:15px;font-weight:600;cursor:pointer;">
            🎙 Start Recording
          </button>
          <div id="mm-success" style="display:none;text-align:center;padding:20px;">
            <div style="font-size:48px;margin-bottom:8px;">✅</div>
            <p style="color:#4ecdc4;font-weight:600;">Enrollment complete!</p>
          </div>
        </div>

        <button id="mm-close-btn" style="position:absolute;top:16px;right:16px;background:none;border:none;
                color:#666;font-size:20px;cursor:pointer;">✕</button>
      </div>
    `;

    document.body.appendChild(container);
    setupEnrollModal(container);
  }

  function setupEnrollModal(container) {
    const nameInput = container.querySelector('#mm-name-input');
    const step1 = container.querySelector('#mm-step1');
    const step2 = container.querySelector('#mm-step2');
    const nextBtn = container.querySelector('#mm-next-btn');
    const recordBtn = container.querySelector('#mm-record-btn');
    const closeBtn = container.querySelector('#mm-close-btn');
    const canvas = container.querySelector('#mm-waveform');
    const countdown = container.querySelector('#mm-countdown');
    const success = container.querySelector('#mm-success');
    const steps = container.querySelectorAll('.mm-step');

    // Pre-fill name from Meet DOM
    const meetName = document.querySelector('[data-self-name]')?.getAttribute('data-self-name') ||
                     document.querySelector('.zWfAib')?.textContent || '';
    if (meetName) nameInput.value = meetName;

    closeBtn.addEventListener('click', () => container.remove());

    nextBtn.addEventListener('click', () => {
      if (!nameInput.value.trim()) {
        nameInput.style.borderColor = '#ff6b6b';
        return;
      }
      step1.style.display = 'none';
      step2.style.display = 'block';
      steps[0].style.background = '#4ecdc4';
      steps[1].style.background = '#6c63ff';
    });

    recordBtn.addEventListener('click', async () => {
      recordBtn.disabled = true;
      recordBtn.textContent = '⏺ Recording...';
      countdown.style.display = 'block';

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);

        // Draw waveform
        drawWaveform(canvas, analyser);

        const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
        const chunks = [];
        recorder.ondataavailable = e => chunks.push(e.data);
        recorder.start();

        // Countdown
        let remaining = 10;
        const countdownInterval = setInterval(() => {
          remaining--;
          countdown.textContent = remaining;
          if (remaining <= 0) clearInterval(countdownInterval);
        }, 1000);

        // Stop after 10s
        setTimeout(async () => {
          recorder.stop();
          stream.getTracks().forEach(t => t.stop());
          ctx.close();

          recorder.onstop = async () => {
            const blob = new Blob(chunks, { type: 'audio/webm' });
            await enrollVoice(nameInput.value.trim(), blob);
            countdown.style.display = 'none';
            recordBtn.style.display = 'none';
            canvas.style.display = 'none';
            success.style.display = 'block';
            setTimeout(() => container.remove(), 2500);
          };
        }, 10000);
      } catch (err) {
        console.error('[MeetMind] Mic access error:', err);
        recordBtn.disabled = false;
        recordBtn.textContent = '❌ Mic access denied — try again';
      }
    });
  }

  function drawWaveform(canvas, analyser) {
    const ctx = canvas.getContext('2d');
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    let animating = true;

    function draw() {
      if (!animating) return;
      requestAnimationFrame(draw);
      analyser.getByteTimeDomainData(dataArray);
      ctx.fillStyle = '#0d0d1a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#6c63ff';
      ctx.beginPath();
      const sliceWidth = canvas.width / bufferLength;
      let x = 0;
      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0;
        const y = (v * canvas.height) / 2;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        x += sliceWidth;
      }
      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();
    }
    draw();
    return () => { animating = false; };
  }

  async function enrollVoice(name, audioBlob) {
    const token = localStorage.getItem('meetmind_token');
    const formData = new FormData();
    formData.append('name', name);
    formData.append('voiceBlob', audioBlob, 'enrollment.webm');
    formData.append('meetingId', meetId);

    try {
      const res = await fetch(`${API_BASE}/speakers/enroll`, {
        method: 'POST',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
        body: formData
      });
      if (res.ok) {
        chrome.storage.local.set({ [`enrolled_${meetId}`]: true });
        console.log('[MeetMind] Voice enrollment successful');
      }
    } catch (err) {
      console.error('[MeetMind] Enrollment error:', err);
    }
  }

  // ── Live Caption Overlay ───────────────────────────────────────────────────
  function injectOverlay() {
    if (overlayInjected) return;
    overlayInjected = true;

    const overlay = document.createElement('div');
    overlay.id = 'meetmind-caption-overlay';
    overlay.style.cssText = `
      position: fixed; bottom: 80px; left: 20px; width: 380px; max-height: 200px;
      background: rgba(0,0,0,0.82); backdrop-filter: blur(12px);
      border: 1px solid rgba(108,99,255,0.4); border-radius: 14px;
      padding: 12px 16px; z-index: 99998; overflow: hidden;
      font-family: 'Google Sans', sans-serif; transition: opacity 0.3s ease;
    `;
    overlay.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;padding-bottom:8px;
                  border-bottom:1px solid rgba(255,255,255,0.1);">
        <span style="font-size:10px;font-weight:700;color:#6c63ff;letter-spacing:1px;">MEETMIND LIVE</span>
        <span id="mm-rec-dot" style="width:6px;height:6px;background:#ff4444;border-radius:50%;animation:pulse 1.5s infinite;"></span>
      </div>
      <div id="mm-captions-list" style="display:flex;flex-direction:column;gap:6px;"></div>
    `;

    const style = document.createElement('style');
    style.textContent = `@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.3} }`;
    document.head.appendChild(style);
    document.body.appendChild(overlay);
  }

  function updateCaptions(segment) {
    const list = document.getElementById('mm-captions-list');
    if (!list) return;

    const el = document.createElement('div');
    el.style.cssText = 'display:flex;gap:8px;align-items:flex-start;animation:fadeIn 0.3s ease;';
    const colors = ['#6c63ff','#4ecdc4','#ff6b9d','#ffd93d','#95e1d3'];
    const colorIdx = Math.abs(hashStr(segment.speakerName)) % colors.length;
    el.innerHTML = `
      <span style="font-size:11px;font-weight:700;color:${colors[colorIdx]};
                   white-space:nowrap;padding-top:2px;">${segment.speakerName}</span>
      <span style="font-size:13px;color:#e0e0f0;line-height:1.4;">${segment.text}</span>
    `;
    list.appendChild(el);

    // Keep only last 3 segments
    while (list.children.length > 3) list.removeChild(list.firstChild);
  }

  function hashStr(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
    return hash;
  }

  // ── Participant sync ───────────────────────────────────────────────────────
  function syncParticipants() {
    const token = localStorage.getItem('meetmind_token');
    if (!token || !meetId) return;

    // Scrape participant names from Meet DOM
    const participants = [];
    const participantEls = document.querySelectorAll('[data-participant-id], .KF4T6b');
    participantEls.forEach(el => {
      const name = el.getAttribute('data-participant-id') ||
                   el.querySelector('[data-self-name]')?.textContent ||
                   el.textContent?.trim();
      if (name) participants.push(name);
    });

    fetch(`${API_BASE}/meetings/${meetId}/participants`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ participants })
    }).catch(() => {});
  }

  // ── Listen for messages from background.js ────────────────────────────────
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'WS_MESSAGE') {
      const { data } = message;
      if (data.type === 'CAPTION' && overlayVisible) {
        updateCaptions(data.segment);
      }
      if (data.type === 'STATUS_UPDATE') {
        console.log('[MeetMind] Status update:', data.status);
      }
    }
    if (message.type === 'TOGGLE_OVERLAY') {
      overlayVisible = message.visible;
      const overlay = document.getElementById('meetmind-caption-overlay');
      if (overlay) overlay.style.opacity = message.visible ? '1' : '0';
    }
  });

  // ── Init ──────────────────────────────────────────────────────────────────
  meetId = extractMeetId();
  if (meetId) {
    console.log('[MeetMind] Detected Meet ID:', meetId);
    chrome.storage.local.set({ currentMeetId: meetId });
    watchForJoin();
  }
})();
