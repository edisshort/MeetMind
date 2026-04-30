// MeetMind AI — pages/Analytics.jsx
import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import SentimentChart from '../components/SentimentChart.jsx';
import TalkTimePie from '../components/TalkTimePie.jsx';
import WordCloud from '../components/WordCloud.jsx';
import toast from 'react-hot-toast';
import './Analytics.css';

export default function Analytics() {
  const { meetId } = useParams();
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState(null);
  const [segments, setSegments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.getAnalytics(meetId),
      api.getTranscripts(meetId)
    ])
      .then(([a, s]) => { setAnalytics(a); setSegments(s); })
      .catch(err => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [meetId]);

  if (loading) {
    return (
      <div className="analytics-page">
        <div className="empty-state"><div className="spinner" /></div>
      </div>
    );
  }

  const allText = segments.map(s => s.text).join(' ');
  const giniPct = analytics?.fairnessScore ? Math.round(analytics.fairnessScore * 100) : 0;

  return (
    <div className="analytics-page">
      <header className="analytics-header">
        <button className="btn btn-secondary btn-sm" onClick={() => navigate(`/meeting/${meetId}`)}>← Back</button>
        <h1>📊 Analytics — <span className="mono">{meetId}</span></h1>
      </header>

      <main className="analytics-main">
        {/* KPI Cards */}
        <div className="kpi-row">
          <div className="kpi-card card">
            <span className="kpi-value">{formatDuration(analytics?.duration || 0)}</span>
            <span className="kpi-label">Duration</span>
          </div>
          <div className="kpi-card card">
            <span className="kpi-value">{analytics?.wordCount?.toLocaleString() || 0}</span>
            <span className="kpi-label">Words Spoken</span>
          </div>
          <div className="kpi-card card">
            <span className="kpi-value">{analytics?.todoCompletionRate || 0}%</span>
            <span className="kpi-label">Todo Completion</span>
          </div>
          <div className="kpi-card card" style={{ borderColor: giniPct > 60 ? 'rgba(255,107,107,0.4)' : 'var(--border)' }}>
            <span className="kpi-value" style={{ color: giniPct > 60 ? 'var(--danger)' : 'var(--success)' }}>
              {giniPct}
            </span>
            <span className="kpi-label">Fairness Score (Gini)</span>
            {analytics?.fairnessInsight && (
              <span className="kpi-hint">{analytics.fairnessInsight}</span>
            )}
          </div>
        </div>

        {/* Charts */}
        <div className="analytics-grid">
          <div className="card chart-card">
            <h2 className="chart-title">🕐 Talk Time Distribution</h2>
            <TalkTimePie data={analytics?.talkTime || []} />
          </div>

          <div className="card chart-card">
            <h2 className="chart-title">💬 Sentiment Timeline</h2>
            <SentimentChart data={analytics?.sentimentTimeline || []} />
          </div>
        </div>

        {/* Talk Time Table */}
        {analytics?.talkTime?.length > 0 && (
          <div className="card">
            <h2 className="chart-title">👥 Speaker Breakdown</h2>
            <table className="speaker-table">
              <thead>
                <tr>
                  <th>Speaker</th>
                  <th>Time</th>
                  <th>Share</th>
                  <th>Bar</th>
                </tr>
              </thead>
              <tbody>
                {analytics.talkTime.map((sp, i) => (
                  <tr key={i}>
                    <td><span className="speaker-dot-sm" style={{ background: COLORS[i % COLORS.length] }} />{sp.speakerName}</td>
                    <td>{formatDuration(sp.seconds)}</td>
                    <td>{sp.percent}%</td>
                    <td>
                      <div className="bar-track">
                        <div
                          className="bar-fill"
                          style={{
                            width: `${sp.percent}%`,
                            background: sp.percent > 60 ? 'var(--danger)' : COLORS[i % COLORS.length]
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Topic Frequency */}
        {analytics?.topicFrequency?.length > 0 && (
          <div className="card">
            <h2 className="chart-title">🏷 Topic Frequency</h2>
            <div className="topic-bars">
              {analytics.topicFrequency.slice(0, 10).map((t, i) => (
                <div key={i} className="topic-bar-row">
                  <span className="topic-label">{t.topic}</span>
                  <div className="bar-track" style={{ flex: 1 }}>
                    <div className="bar-fill" style={{ width: `${Math.min(100, (t.count / analytics.topicFrequency[0].count) * 100)}%`, background: 'var(--accent)' }} />
                  </div>
                  <span className="topic-count text-muted text-xs">{t.count}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Word Cloud */}
        {allText && (
          <div className="card">
            <h2 className="chart-title">☁ Word Cloud</h2>
            <WordCloud text={allText} />
          </div>
        )}
      </main>
    </div>
  );
}

const COLORS = ['#6c63ff', '#4ecdc4', '#ff6b9d', '#ffd93d', '#95e1d3', '#a29bfe', '#fd79a8'];

function formatDuration(s) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}
