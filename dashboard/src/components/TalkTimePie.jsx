// MeetMind AI — components/TalkTimePie.jsx
import React from 'react';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const COLORS = ['#6c63ff','#4ecdc4','#ff6b9d','#ffd93d','#95e1d3','#a29bfe','#fd79a8'];

function formatTime(s) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}m ${sec}s`;
}

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div style={{
      background: 'var(--bg-card)', border: '1px solid var(--border)',
      borderRadius: 8, padding: '10px 14px', fontSize: 12
    }}>
      <p style={{ color: payload[0].fill, fontWeight: 700, marginBottom: 4 }}>{d.speakerName}</p>
      <p style={{ color: 'var(--text-secondary)' }}>{formatTime(d.seconds)} · {d.percent}%</p>
      {d.percent > 60 && (
        <p style={{ color: 'var(--danger)', marginTop: 4 }}>⚠ Dominated conversation</p>
      )}
    </div>
  );
};

const renderCustomLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => {
  if (percent < 0.08) return null;
  const RADIAN = Math.PI / 180;
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);
  return (
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight={700}>
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  );
};

export default function TalkTimePie({ data = [] }) {
  if (!data.length) {
    return (
      <div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
        No talk-time data yet
      </div>
    );
  }

  const totalSeconds = data.reduce((a, d) => a + d.seconds, 0);

  return (
    <div>
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <Pie
            data={data}
            dataKey="seconds"
            nameKey="speakerName"
            cx="50%"
            cy="50%"
            outerRadius={90}
            innerRadius={50}
            labelLine={false}
            label={renderCustomLabel}
          >
            {data.map((entry, i) => (
              <Cell
                key={entry.speakerName}
                fill={entry.percent > 60 ? '#ff4444' : COLORS[i % COLORS.length]}
                stroke="none"
              />
            ))}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
          <Legend
            wrapperStyle={{ fontSize: 12, color: 'var(--text-secondary)' }}
            formatter={(value) => value}
          />
          {/* Centre label */}
          <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle" fill="var(--text-muted)" fontSize={11}>
            {formatTime(totalSeconds)}
          </text>
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
