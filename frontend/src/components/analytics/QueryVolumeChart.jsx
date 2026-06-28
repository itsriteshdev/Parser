import React from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-card px-3 py-2 text-sm">
        <p className="font-semibold text-ink dark:text-gray-200 mb-1">{label}</p>
        {payload.map((p, i) => (
          <p key={i} className="text-ink-muted">
            Queries: <span className="font-semibold text-primary-500">{p.value}</span>
          </p>
        ))}
      </div>
    );
  }
  return null;
};

export function QueryVolumeChart({ data }) {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-ink-muted text-sm">
        No query history available
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={200}>
      <AreaChart data={data} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
        <defs>
          <linearGradient id="colorQueries" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#FF6B00" stopOpacity={0.2}/>
            <stop offset="95%" stopColor="#FF6B00" stopOpacity={0}/>
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" strokeOpacity={0.5} vertical={false} />
        <XAxis
          dataKey="time"
          axisLine={false}
          tickLine={false}
          tick={{ fill: '#9CA3AF', fontSize: 10 }}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          tick={{ fill: '#9CA3AF', fontSize: 10 }}
        />
        <Tooltip content={<CustomTooltip />} />
        <Area
          type="monotone"
          dataKey="queries"
          stroke="#FF6B00"
          strokeWidth={2}
          fillOpacity={1}
          fill="url(#colorQueries)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
