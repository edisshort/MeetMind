// MeetMind AI — pages/MeetingList.jsx
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import './MeetingList.css';

const STATUS_COLORS = {
  recording: '#ff4444',
  processing: '#ffd93d',
  pending_review: '#6c63ff',
  published: '#4ecdc4'
};

const STATUS_LABELS = {
  recording: '⏺ Recording',
  processing: '⚙ Processing',
  pending_review: '👁 Pending Review',
  published: '✅ Published'
};

export default function MeetingList() {
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api.getMeetings()
      .then(setMeetings)
      .catch(err => toast.error(err.message))
      .finally(() => setLoading(false));
  }, []);

  function handleLogout() {
    localStorage.clear();
    navigate('/');
  }

  return (
    <div className="meetings-page">
      <header className="meetings-header">
        <div className="logo-row">
          <span className="logo-mark">🧠</span>
          <h1>MeetMind <span>AI</span></h1>
        </div>
        <div className="header-actions">
          <button className="btn btn-primary btn-sm" onClick={() => navigate('/')}>
            + New Meeting
          </button>
          <button className="btn btn-secondary btn-sm" onClick={handleLogout}>Sign Out</button>
        </div>
      </header>

      <main className="meetings-main">
        <div className="page-title">
          <h2>Your Meetings</h2>
          <p className="text-muted text-sm">{meetings.length} meeting{meetings.length !== 1 ? 's' : ''} found</p>
        </div>

        {loading ? (
          <div className="skeleton-list">
            {[1,2,3].map(i => <div key={i} className="skeleton meeting-card-skeleton" />)}
          </div>
        ) : meetings.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📹</div>
            <h3>No meetings yet</h3>
            <p>Join a Google Meet and start recording to see your meetings here.</p>
            <button className="btn btn-primary" onClick={() => navigate('/')}>Join a Meeting</button>
          </div>
        ) : (
          <div className="meetings-grid">
            {meetings.map(meeting => (
              <div
                key={meeting._id}
                className="meeting-card card"
                onClick={() => navigate(`/meeting/${meeting.meetId}`)}
              >
                <div className="meeting-card-header">
                  <div>
                    <h3 className="meeting-title">{meeting.title || meeting.meetId}</h3>
                    <p className="meeting-id text-muted text-xs mono">{meeting.meetId}</p>
                  </div>
                  <span
                    className="status-dot"
                    style={{ background: STATUS_COLORS[meeting.status] || '#666' }}
                    title={STATUS_LABELS[meeting.status]}
                  />
                </div>

                <div className="meeting-meta">
                  <div className="meta-item">
                    <span className="meta-icon">📅</span>
                    <span>{meeting.startedAt ? format(new Date(meeting.startedAt), 'MMM d, yyyy · h:mm a') : '—'}</span>
                  </div>
                  <div className="meta-item">
                    <span className="meta-icon">👥</span>
                    <span>{meeting.participants?.length || 0} participants</span>
                  </div>
                </div>

                <div className="meeting-card-footer">
                  <span
                    className="badge"
                    style={{
                      background: `${STATUS_COLORS[meeting.status]}22`,
                      color: STATUS_COLORS[meeting.status]
                    }}
                  >
                    {STATUS_LABELS[meeting.status] || meeting.status}
                  </span>
                  {meeting.recurringGroupId && (
                    <span className="badge badge-purple">🔁 Recurring</span>
                  )}
                  <span className="open-link">View →</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
