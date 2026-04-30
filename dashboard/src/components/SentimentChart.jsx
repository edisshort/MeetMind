// MeetMind AI — components/SentimentChart.jsx
import React from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, ReferenceLine
} from 'recharts';

const COLORS = ['#6c63ff','#4ecdc4','#ff6b9d','#ffd93d','#95e1d3','#a29bfe'];

export default function SentimentChart({ data = [] }) {
  if (!data.length) {
    return (
      <div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
        No sentiment data yet
      </div>
    );
  }

  // Group by minute, pivot by speaker
  const minuteMap = {};
  const speakers = [...new Set(data.map(d => d.speaker))];

  data.forEach(d => {
    if (!minuteMap[d.minute]) minuteMap[d.minute] = { minute: d.minute };
    minuteMap[d.minute][d.speaker] = d.score;
  });

  const chartData = Object.values(minuteMap).sort((a, b) => a.minute - b.minute);

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
      <div style={{
        background: 'var(--bg-card)', border: '1px solid var(--border)',
        borderRadius: 8, padding: '10px 14px', fontSize: 12
      }}>
        <p style={{ color: 'var(--text-muted)', marginBottom: 6 }}>Minute {label}</p>
        {payload.map((p, i) => (
          <p key={i} style={{ color: p.color }}>
            {p.name}: {p.value?.toFixed(2)}
          </p>
        ))}
      </div>
    );
  };

  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={chartData} margin={{ top: 8, right: 16, left: -24, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
        <XAxis
          dataKey="minute"
          tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
          tickFormatter={v => `${v}m`}
        />
        <YAxis
          domain={[-1, 1]}
          tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
          tickFormatter={v => v.toFixed(1)}
        />
        <ReferenceLine y={0} stroke="rgba(255,255,255,0.15)" strokeDasharray="4 4" />
        <Tooltip content={<CustomTooltip />} />
        <Legend
          wrapperStyle={{ fontSize: 12, color: 'var(--text-secondary)' }}
        />
        {speakers.map((speaker, i) => (
          <Line
            key={speaker}
            type="monotone"
            dataKey={speaker}
            stroke={COLORS[i % COLORS.length]}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 5, strokeWidth: 0 }}
            connectNulls
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
