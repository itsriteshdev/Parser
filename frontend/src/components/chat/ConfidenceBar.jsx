import React from 'react';

export function ConfidenceBar({ score, className = '' }) {
  const pct = Math.round(score * 100);
  const level = pct >= 70 ? 'high' : pct >= 40 ? 'medium' : 'low';

  const colors = {
    high:   { bar: 'bg-green-500',  text: 'text-green-600 dark:text-green-400',  label: 'High' },
    medium: { bar: 'bg-yellow-500', text: 'text-yellow-600 dark:text-yellow-400', label: 'Medium' },
    low:    { bar: 'bg-red-500',    text: 'text-red-600 dark:text-red-400',       label: 'Low' },
  };

  const c = colors[level];

  return (
    <div className={`${className}`}>
      <div className="flex justify-between items-center mb-1">
        <span className="text-xs text-ink-muted">Relevance Score</span>
        <span className={`text-xs font-semibold ${c.text}`}>{pct}% · {c.label}</span>
      </div>
      <div className="h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ease-out ${c.bar}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
