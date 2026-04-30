// MeetMind AI — components/SummaryPanel.jsx
import React, { useState, useEffect } from 'react';
import { api } from '../api/client.js';
import toast from 'react-hot-toast';
import './SummaryPanel.css';

export default function SummaryPanel({ meetId, isOrganiser, onPublish }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);
  const [editText, setEditText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.getSummary(meetId)
      .then(data => { setSummary(data); setEditText(data?.summaryText || ''); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [meetId]);

  async function handleSave() {
    setSaving(true);
    try {
      const updated = await api.updateSummary(meetId, { summaryText: editText });
      setSummary(updated);
      setEditMode(false);
      toast.success('Summary saved');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="summary-loading"><div className="spinner" /></div>;

  if (!summary) {
    return (
      <div className="summary-empty card">
        <div className="summary-empty-icon">⚙</div>
        <h3>Summary not yet available</h3>
        <p>The AI is still processing your meeting. Check back soon.</p>
      </div>
    );
  }

  return (
    <div className="summary-panel">
      {/* Summary Text */}
      <div className="card summary-card">
        <div className="summary-card-header">
          <h2 className="summary-section-title">✨ AI Summary</h2>
          {isOrganiser && !editMode && (
            <button className="btn btn-secondary btn-sm" onClick={() => setEditMode(true)}>✏ Edit</button>
          )}
          {isOrganiser && editMode && (
            <div className="flex gap-1">
              <button className="btn btn-primary btn-sm" onClick={handleSave} disabled={saving}>
                {saving ? <span className="spinner" /> : 'Save'}
              </button>
              <button className="btn btn-secondary btn-sm" onClick={() => setEditMode(false)}>Cancel</button>
            </div>
          )}
        </div>

        {editMode ? (
          <textarea
            className="summary-textarea"
            value={editText}
            onChange={e => setEditText(e.target.value)}
            rows={8}
          />
        ) : (
          <p className="summary-text">{summary.summaryText || 'No summary available.'}</p>
        )}

        {summary.editedByOrganiser && (
          <span className="edited-badge">✏ Edited by organiser</span>
        )}
      </div>

      {/* Contradictions */}
      {summary.contradictions?.length > 0 && (
        <div className="card contradiction-card">
          <h2 className="summary-section-title danger">⚡ Contradictions Detected</h2>
          <div className="contradiction-list">
            {summary.contradictions.map((c, i) => (
              <div key={i} className="contradiction-item">
                <div className="contradiction-topic">{c.topic}</div>
                <div className="contradiction-row">
                  <div className="contradiction-statement earlier">
                    <span className="contradiction-time">{formatTime(c.earlyTimestamp)}</span>
                    <p>"{c.earlierStatement}"</p>
                  </div>
                  <span className="contradiction-arrow">→</span>
                  <div className="contradiction-statement later">
                    <span className="contradiction-time">{formatTime(c.lateTimestamp)}</span>
                    <p>"{c.laterStatement}"</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Key Decisions + Risk Flags */}
      <div className="grid-2">
        {summary.keyDecisions?.length > 0 && (
          <div className="card">
            <h2 className="summary-section-title">📋 Key Decisions</h2>
            <ul className="decision-list">
              {summary.keyDecisions.map((d, i) => (
                <li key={i} className="decision-item">{d}</li>
              ))}
            </ul>
          </div>
        )}

        {summary.riskFlags?.length > 0 && (
          <div className="card">
            <h2 className="summary-section-title warning">⚠ Risk Flags</h2>
            <ul className="decision-list risk">
              {summary.riskFlags.map((r, i) => (
                <li key={i} className="decision-item risk-item">{r}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Topics */}
      {summary.topics?.length > 0 && (
        <div className="card">
          <h2 className="summary-section-title">🏷 Topics</h2>
          <div className="topics-grid">
            {summary.topics.map((t, i) => (
              <span key={i} className="topic-chip">{t}</span>
            ))}
          </div>
        </div>
      )}

      {/* Recurring Diff */}
      {summary.recurringDiff && (
        <div className="card recurring-diff-card">
          <h2 className="summary-section-title">🔁 vs. Last Meeting</h2>
          {summary.recurringDiff.forgotten?.length > 0 && (
            <div className="diff-section">
              <h3 className="diff-label warning">Potentially Forgotten ({summary.recurringDiff.forgotten.length})</h3>
              <ul className="decision-list">{summary.recurringDiff.forgotten.map((f,i) => <li key={i}>{f}</li>)}</ul>
            </div>
          )}
          {summary.recurringDiff.revisited?.length > 0 && (
            <div className="diff-section">
              <h3 className="diff-label success">Revisited ({summary.recurringDiff.revisited.length})</h3>
              <ul className="decision-list">{summary.recurringDiff.revisited.map((r,i) => <li key={i}>{r}</li>)}</ul>
            </div>
          )}
        </div>
      )}

      {/* Publish Button */}
      {isOrganiser && !summary.publishedAt && (
        <div className="publish-row">
          <button className="btn btn-primary btn-lg" onClick={onPublish}>
            📤 Publish to Participants
          </button>
          <p className="text-muted text-sm">Participants will be able to view the summary once published.</p>
        </div>
      )}

      {summary.publishedAt && (
        <div className="published-notice">
          ✅ Published on {new Date(summary.publishedAt).toLocaleDateString()}
        </div>
      )}
    </div>
  );
}

function formatTime(s) {
  if (!s) return '—';
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}
