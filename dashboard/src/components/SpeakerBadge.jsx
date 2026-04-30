// MeetMind AI — components/SpeakerBadge.jsx
import React from 'react';
import './SpeakerBadge.css';

const COLORS = ['#6c63ff','#4ecdc4','#ff6b9d','#ffd93d','#95e1d3','#a29bfe','#fd79a8','#55efc4'];
const colorCache = {};
let idx = 0;

function getSpeakerColor(name) {
  if (!colorCache[name]) { colorCache[name] = COLORS[idx % COLORS.length]; idx++; }
  return colorCache[name];
}

function getInitials(name) {
  if (!name) return '?';
  if (name === 'Unknown Speaker') return '?';
  return name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
}

function getSpeakerStats(name, segments = []) {
  const segs = segments.filter(s => s.speakerName === name);
  const words = segs.reduce((a, s) => a + (s.text || '').split(/\s+/).filter(Boolean).length, 0);
  const totalTime = segs.reduce((a, s) => a + ((s.endTime || 0) - (s.startTime || 0)), 0);
  const totalAllTime = segments.reduce((a, s) => a + ((s.endTime || 0) - (s.startTime || 0)), 0);
  const pct = totalAllTime > 0 ? Math.round((totalTime / totalAllTime) * 100) : 0;
  return { words, pct };
}

export default function SpeakerBadge({ name, segments = [], showTooltip = true }) {
  const color = getSpeakerColor(name || 'Unknown');
  const initials = getInitials(name);
  const isUnknown = !name || name === 'Unknown Speaker';
  const stats = showTooltip ? getSpeakerStats(name, segments) : null;

  return (
    <div className="speaker-badge-wrap" title={showTooltip && stats ? `${name} — ${stats.words} words · ${stats.pct}% talk time` : name}>
      <div
        className="speaker-badge"
        style={{
          background: isUnknown ? 'rgba(255,217,61,0.15)' : `${color}22`,
          border: `1px solid ${isUnknown ? '#ffd93d' : color}55`,
          color: isUnknown ? '#ffd93d' : color
        }}
      >
        <span className="speaker-initials">{initials}</span>
        <span className="speaker-name">{name || 'Unknown'}</span>
      </div>
    </div>
  );
}
