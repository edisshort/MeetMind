// MeetMind AI — components/TranscriptViewer.jsx
import React, { useState, useEffect, useRef } from 'react';
import { api } from '../api/client.js';
import SpeakerBadge from './SpeakerBadge.jsx';
import toast from 'react-hot-toast';
import './TranscriptViewer.css';

const SENTIMENT_EMOJI = (score) => {
  if (score >= 0.4) return { label: 'Positive', emoji: '😊' };
  if (score >= 0.1) return { label: 'Neutral', emoji: '😐' };
  if (score >= -0.1) return { label: 'Neutral', emoji: '😐' };
  if (score >= -0.4) return { label: 'Uncertain', emoji: '😟' };
  return { label: 'Frustrated', emoji: '😠' };
};

export default function TranscriptViewer({ meetId, liveSegments = [], isOrganiser }) {
  const [segments, setSegments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterSpeaker, setFilterSpeaker] = useState('All');
  const [reassigning, setReassigning] = useState(null);
  const [speakers, setSpeakers] = useState([]);
  const bottomRef = useRef(null);

  useEffect(() => {
    api.getTranscripts(meetId)
      .then(setSegments)
      .catch(err => toast.error(err.message))
      .finally(() => setLoading(false));

    api.getSpeakers(meetId).then(setSpeakers).catch(() => {});
  }, [meetId]);

  // Merge live segments
  const allSegments = [...segments, ...liveSegments.filter(ls =>
    !segments.some(s => s.startTime === ls.startTime && s.speakerName === ls.speakerName)
  )];

  // Auto-scroll on live segments
  useEffect(() => {
    if (liveSegments.length > 0) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [liveSegments.length]);

  // Filter
  const uniqueSpeakers = ['All', ...new Set(allSegments.map(s => s.speakerName))];
  const filtered = allSegments.filter(seg => {
    const matchSearch = !search || seg.text.toLowerCase().includes(search.toLowerCase()) ||
      seg.speakerName.toLowerCase().includes(search.toLowerCase());
    const matchSpeaker = filterSpeaker === 'All' || seg.speakerName === filterSpeaker;
    return matchSearch && matchSpeaker;
  });

  function highlight(text, query) {
    if (!query) return text;
    const parts = text.split(new RegExp(`(${query})`, 'gi'));
    return parts.map((part, i) =>
      part.toLowerCase() === query.toLowerCase()
        ? <mark key={i} className="highlight">{part}</mark>
        : part
    );
  }

  async function handleReassign(segmentId, newName) {
    try {
      await api.reassignSegment(segmentId, newName);
      setSegments(prev => prev.map(s => s._id === segmentId ? { ...s, speakerName: newName } : s));
      toast.success('Speaker reassigned');
    } catch (err) {
      toast.error(err.message);
    }
    setReassigning(null);
  }

  function formatTime(s) {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, '0')}`;
  }

  return (
    <div className="transcript-viewer">
      {/* Controls */}
      <div className="transcript-controls">
        <input
          className="input search-input"
          type="text"
          placeholder="🔍 Search transcript..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select
          className="input speaker-filter"
          value={filterSpeaker}
          onChange={e => setFilterSpeaker(e.target.value)}
        >
          {uniqueSpeakers.map(sp => (
            <option key={sp} value={sp}>{sp}</option>
          ))}
        </select>
        <span className="seg-count text-muted text-xs">
          {filtered.length} segments
        </span>
      </div>

      {/* Segments */}
      <div className="segments-list">
        {loading && (
          <div className="segments-loading">
            {[1,2,3,4].map(i => <div key={i} className="skeleton seg-skeleton" />)}
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="empty-transcript">
            <span>📭</span>
            <p>{search ? 'No segments match your search' : 'No transcript segments yet'}</p>
          </div>
        )}

        {filtered.map((seg, i) => {
          const sentiment = SENTIMENT_EMOJI(seg.sentiment || 0);
          const isUnknown = seg.isUnknown || seg.speakerName === 'Unknown Speaker';

          return (
            <div
              key={seg._id || i}
              className={`segment-item ${isUnknown ? 'segment-unknown' : ''}`}
              style={{ borderLeftColor: getSpeakerColor(seg.speakerName) }}
            >
              <div className="segment-header">
                <SpeakerBadge name={seg.speakerName} segments={allSegments} />
                <span className="segment-time text-xs text-muted">{formatTime(seg.startTime)}</span>
                <span className="sentiment-badge" title={`${sentiment.label}: ${seg.sentiment?.toFixed(2)}`}>
                  {sentiment.emoji}
                </span>
                {isUnknown && (
                  <span className="badge badge-gold text-xs">❓ Unknown</span>
                )}
              </div>

              <p className="segment-text">{highlight(seg.text, search)}</p>

              {/* Organiser reassign */}
              {isOrganiser && isUnknown && (
                <div className="reassign-row">
                  {reassigning === seg._id ? (
                    <div className="reassign-controls">
                      <select className="input input-sm" onChange={e => handleReassign(seg._id, e.target.value)}>
                        <option value="">— Select speaker —</option>
                        {speakers.map(sp => (
                          <option key={sp._id} value={sp.name}>{sp.name}</option>
                        ))}
                      </select>
                      <button className="btn btn-secondary btn-sm" onClick={() => setReassigning(null)}>Cancel</button>
                    </div>
                  ) : (
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => setReassigning(seg._id)}
                    >
                      Reassign Speaker
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}

const SPEAKER_COLORS = ['#6c63ff','#4ecdc4','#ff6b9d','#ffd93d','#95e1d3','#a29bfe','#fd79a8','#55efc4'];
const colorCache = {};
let colorIdx = 0;

function getSpeakerColor(name) {
  if (!colorCache[name]) {
    colorCache[name] = SPEAKER_COLORS[colorIdx % SPEAKER_COLORS.length];
    colorIdx++;
  }
  return colorCache[name];
}
