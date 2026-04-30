// MeetMind AI — pages/Login.jsx
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import toast from 'react-hot-toast';
import './Login.css';

export default function Login() {
  const [meetCode, setMeetCode] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    const code = meetCode.trim().replace(/[^a-z0-9-]/gi, '');
    if (!code || !name.trim()) {
      toast.error('Please fill in both fields');
      return;
    }
    setLoading(true);
    try {
      const data = await api.session(code, name.trim());
      localStorage.setItem('meetmind_token', data.token);
      localStorage.setItem('meetmind_role', data.role);
      localStorage.setItem('meetmind_name', name.trim());
      localStorage.setItem('meetmind_meet_id', code);
      toast.success(`Joined as ${data.role}`);
      navigate(`/meeting/${code}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      {/* Background orbs */}
      <div className="orb orb-1" />
      <div className="orb orb-2" />
      <div className="orb orb-3" />

      <div className="login-container animate-fade">
        {/* Logo */}
        <div className="login-logo">
          <div className="logo-icon-large">🧠</div>
          <h1 className="login-title">MeetMind <span>AI</span></h1>
          <p className="login-subtitle">
            Real-time transcription · Speaker ID · AI summaries · Smart todos
          </p>
        </div>

        {/* Features */}
        <div className="feature-pills">
          <span className="pill">🎙 Whisper Transcription</span>
          <span className="pill">🎯 Speaker Diarisation</span>
          <span className="pill">✨ Groq AI Summaries</span>
          <span className="pill">📋 Auto Todos</span>
        </div>

        {/* Form */}
        <form className="login-form card" onSubmit={handleSubmit}>
          <h2 className="form-title">Join a Meeting</h2>

          <div className="field">
            <label className="label">Google Meet Room Code</label>
            <input
              id="meet-code-input"
              className="input"
              type="text"
              placeholder="e.g. abc-defg-hij"
              value={meetCode}
              onChange={e => setMeetCode(e.target.value)}
              autoFocus
            />
          </div>

          <div className="field">
            <label className="label">Your Name</label>
            <input
              id="name-input"
              className="input"
              type="text"
              placeholder="e.g. Niomi Vakani"
              value={name}
              onChange={e => setName(e.target.value)}
            />
          </div>

          <button id="join-btn" className="btn btn-primary btn-lg w-full" type="submit" disabled={loading}>
            {loading ? <span className="spinner" /> : '🚀'}
            {loading ? 'Joining...' : 'Join Meeting'}
          </button>

          <p className="login-hint">
            First person to join becomes the <strong>organiser</strong>. Others join as participants.
          </p>
        </form>

        {/* My Meetings link */}
        <button className="btn btn-secondary" onClick={() => navigate('/meetings')}>
          📚 View Past Meetings
        </button>
      </div>
    </div>
  );
}
