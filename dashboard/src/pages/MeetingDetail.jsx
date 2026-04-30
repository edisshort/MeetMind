// MeetMind AI — pages/MeetingDetail.jsx
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api } from '../api/client.js';
import { useMeeting } from '../hooks/useMeeting.js';
import { useWebSocket } from '../hooks/useWebSocket.js';
import { useRole } from '../hooks/useRole.js';
import TranscriptViewer from '../components/TranscriptViewer.jsx';
import SummaryPanel from '../components/SummaryPanel.jsx';
import TodoBoard from '../components/TodoBoard.jsx';
import SentimentChart from '../components/SentimentChart.jsx';
import TalkTimePie from '../components/TalkTimePie.jsx';
import './MeetingDetail.css';

const TABS = ['Transcript', 'Summary', 'Todos', 'Analytics'];

export default function MeetingDetail() {
  const { meetId } = useParams();
  const navigate = useNavigate();
  const role = useRole();
  const { meeting, loading: meetingLoading, refetch } = useMeeting(meetId);
  const [activeTab, setActiveTab] = useState('Transcript');
  const [liveSegments, setLiveSegments] = useState([]);
  const [recurringDiff, setRecurringDiff] = useState(null);
  const [analytics, setAnalytics] = useState(null);

  // Load analytics
  useEffect(() => {
    if (meetId) {
      api.getAnalytics(meetId).then(setAnalytics).catch(() => {});
    }
  }, [meetId]);

  // WebSocket for live updates
  useWebSocket(meetId, (data) => {
    if (data.type === 'CAPTION') {
      setLiveSegments(prev => [...prev.slice(-50), data.segment]);
    }
    if (data.type === 'STATUS_UPDATE') {
      toast.success(`Meeting status: ${data.status}`);
      refetch();
    }
    if (data.type === 'UNKNOWN_SPEAKER') {
      toast('⚠ Unknown speaker detected', { icon: '❓' });
    }
  });

  // Recurring diff
  useEffect(() => {
    api.getSummary(meetId)
      .then(s => { if (s?.recurringDiff) setRecurringDiff(s.recurringDiff); })
      .catch(() => {});
  }, [meetId]);

  async function handlePublish() {
    try {
      await api.publishSummary(meetId);
      toast.success('Meeting published! Participants can now view the summary.');
      refetch();
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleExport(format) {
    const opts = {};
    if (format === 'slack') {
      const url = prompt('Enter your Slack webhook URL:');
      if (!url) return;
      opts.webhookUrl = url;
    }
    if (format === 'notion') {
      const token = prompt('Enter your Notion integration token:');
      if (!token) return;
      opts.notionToken = token;
    }
    try {
      const result = await api.export(meetId, format, opts);
      if (format === 'notion' && result.pageUrl) {
        window.open(result.pageUrl, '_blank');
      }
      toast.success(`Exported to ${format}!`);
    } catch (err) {
      toast.error(err.message);
    }
  }

  const isOrganiser = role === 'organiser';
  const status = meeting?.status;

  return (
    <div className="detail-page">
      {/* Header */}
      <header className="detail-header">
        <div className="detail-header-left">
          <button className="btn btn-secondary btn-sm" onClick={() => navigate('/meetings')}>
            ← Back
          </button>
          <div>
            <h1 className="detail-title">{meeting?.title || meetId}</h1>
            <div className="detail-meta">
              <span className="mono text-xs text-muted">{meetId}</span>
              <span className={`status-chip status-${status}`}>{STATUS_LABELS[status] || status}</span>
              {isOrganiser && <span className="badge badge-teal">Organiser</span>}
            </div>
          </div>
        </div>

        <div className="detail-header-right">
          {isOrganiser && status === 'pending_review' && (
            <button className="btn btn-primary" onClick={handlePublish}>
              📤 Publish Meeting
            </button>
          )}
          {isOrganiser && (
            <div className="export-menu">
              <button className="btn btn-secondary btn-sm" onClick={() => handleExport('slack')}>Slack</button>
              <button className="btn btn-secondary btn-sm" onClick={() => handleExport('notion')}>Notion</button>
            </div>
          )}
          <button className="btn btn-secondary btn-sm" onClick={() => navigate(`/meeting/${meetId}/analytics`)}>
            📊 Analytics
          </button>
        </div>
      </header>

      {/* Recurring Diff Banner */}
      {recurringDiff?.forgotten?.length > 0 && (
        <div className="recurring-banner">
          <span className="recurring-icon">⚠</span>
          <strong>{recurringDiff.forgotten.length} items from last meeting not mentioned today:</strong>
          <span className="text-muted">{recurringDiff.forgotten.slice(0, 2).join(' · ')}{recurringDiff.forgotten.length > 2 ? '…' : ''}</span>
        </div>
      )}

      {/* Live Recording Banner */}
      {status === 'recording' && (
        <div className="live-banner">
          <span className="live-dot" />
          <strong>Live Recording</strong>
          <span className="text-muted text-sm">Segments are being transcribed in real time</span>
        </div>
      )}

      {/* Tab Navigation */}
      <div className="detail-tabs">
        <div className="tabs">
          {TABS.map(tab => (
            <button
              key={tab}
              className={`tab ${activeTab === tab ? 'active' : ''}`}
              onClick={() => setActiveTab(tab)}
            >
              {TAB_ICONS[tab]} {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <main className="detail-content">
        {activeTab === 'Transcript' && (
          <TranscriptViewer meetId={meetId} liveSegments={liveSegments} isOrganiser={isOrganiser} />
        )}
        {activeTab === 'Summary' && (
          <SummaryPanel meetId={meetId} isOrganiser={isOrganiser} onPublish={handlePublish} />
        )}
        {activeTab === 'Todos' && (
          <TodoBoard meetId={meetId} isOrganiser={isOrganiser} />
        )}
        {activeTab === 'Analytics' && analytics && (
          <div className="analytics-inline">
            <div className="grid-2">
              <SentimentChart data={analytics.sentimentTimeline || []} />
              <TalkTimePie data={analytics.talkTime || []} />
            </div>
            {analytics.fairnessInsight && (
              <div className="fairness-insight">
                💡 {analytics.fairnessInsight} (Fairness score: {analytics.fairnessScore})
              </div>
            )}
          </div>
        )}
        {activeTab === 'Analytics' && !analytics && (
          <div className="empty-state"><div className="spinner" /></div>
        )}
      </main>
    </div>
  );
}

const STATUS_LABELS = {
  recording: '⏺ Recording',
  processing: '⚙ Processing',
  pending_review: '👁 Pending Review',
  published: '✅ Published'
};

const TAB_ICONS = {
  Transcript: '📝',
  Summary: '✨',
  Todos: '✅',
  Analytics: '📊'
};
