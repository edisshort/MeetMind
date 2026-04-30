// MeetMind AI — components/EnrollModal.jsx
// Dashboard version of the voice enrollment UI (also used in extension content.js)
import React, { useState, useRef, useEffect } from 'react';
import { api } from '../api/client.js';
import toast from 'react-hot-toast';
import './EnrollModal.css';

export default function EnrollModal({ meetId, onClose, onEnrolled }) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState(localStorage.getItem('meetmind_name') || '');
  const [recording, setRecording] = useState(false);
  const [countdown, setCountdown] = useState(10);
  const [done, setDone] = useState(false);
  const canvasRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const animRef = useRef(null);

  function drawWaveform(analyser, canvas) {
    const ctx = canvas.getContext('2d');
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    function draw() {
      animRef.current = requestAnimationFrame(draw);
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
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        x += sliceWidth;
      }
      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();
    }
    draw();
  }

  async function startRecording() {
    if (!name.trim()) { toast.error('Please enter your name first'); return; }
    setRecording(true);
    chunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      const audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      if (canvasRef.current) drawWaveform(analyser, canvasRef.current);

      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
      recorderRef.current = recorder;
      recorder.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      recorder.start();

      // Countdown
      let remaining = 10;
      const interval = setInterval(() => {
        remaining -= 1;
        setCountdown(remaining);
        if (remaining <= 0) clearInterval(interval);
      }, 1000);

      // Stop after 10s
      setTimeout(async () => {
        recorder.stop();
        stream.getTracks().forEach(t => t.stop());
        audioCtx.close();
        cancelAnimationFrame(animRef.current);

        recorder.onstop = async () => {
          const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
          await submitEnrollment(blob);
        };
      }, 10000);
    } catch (err) {
      setRecording(false);
      toast.error('Microphone access denied. Please allow mic access and try again.');
    }
  }

  async function submitEnrollment(blob) {
    const token = localStorage.getItem('meetmind_token');
    const formData = new FormData();
    formData.append('name', name.trim());
    formData.append('voiceBlob', blob, 'enrollment.webm');
    formData.append('meetingId', meetId);

    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/speakers/enroll`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });
      if (!res.ok) throw new Error(await res.text());
      setDone(true);
      setRecording(false);
      toast.success('Voice enrolled! You\'ll be identified in future recordings.');
      onEnrolled?.();
      setTimeout(onClose, 2000);
    } catch (err) {
      toast.error(`Enrollment failed: ${err.message}`);
      setRecording(false);
    }
  }

  return (
    <div className="enroll-overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="enroll-modal">
        {/* Header */}
        <div className="enroll-header">
          <div className="enroll-logo">🧠 <span>Voice Enrollment</span></div>
          <button className="enroll-close" onClick={onClose}>✕</button>
        </div>

        {/* Step indicators */}
        <div className="enroll-steps">
          <div className={`enroll-step-dot ${step >= 1 ? 'active' : ''}`} />
          <div className="enroll-step-line" />
          <div className={`enroll-step-dot ${step >= 2 ? 'active' : ''}`} />
        </div>

        {done ? (
          <div className="enroll-success">
            <div className="success-icon">✅</div>
            <h3>Enrollment complete!</h3>
            <p>Your voice has been registered. You'll be identified in transcripts.</p>
          </div>
        ) : step === 1 ? (
          <div className="enroll-step">
            <h2 className="enroll-title">Step 1 — Your Name</h2>
            <p className="enroll-desc">Enter the name that will appear in transcripts.</p>
            <input
              className="input"
              type="text"
              placeholder="e.g. Niomi Vakani"
              value={name}
              onChange={e => setName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && name.trim() && setStep(2)}
              autoFocus
            />
            <button
              className="btn btn-primary w-full"
              onClick={() => name.trim() && setStep(2)}
              disabled={!name.trim()}
            >
              Next →
            </button>
          </div>
        ) : (
          <div className="enroll-step">
            <h2 className="enroll-title">Step 2 — Voice Sample</h2>
            <p className="enroll-desc">
              Speak naturally for <strong>10 seconds</strong> — read anything aloud, introduce yourself, etc.
            </p>

            <canvas
              ref={canvasRef}
              className="enroll-waveform"
              width={380}
              height={72}
            />

            {recording && (
              <div className="enroll-countdown">{countdown}</div>
            )}

            {!recording && (
              <button className="btn btn-primary w-full" onClick={startRecording}>
                🎙 Start 10s Recording
              </button>
            )}
            {recording && (
              <div className="recording-status">
                <span className="rec-dot-anim" />
                Recording... speak naturally
              </div>
            )}
          </div>
        )}

        <p className="enroll-privacy">
          🔒 Your voice data is only used within this meeting for speaker identification.
        </p>
      </div>
    </div>
  );
}
