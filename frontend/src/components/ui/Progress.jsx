import React from 'react';

export function Progress({ value = 0, max = 100, className = '', shimmer = false, color = 'orange' }) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));

  const trackColors = {
    orange: 'bg-primary-100 dark:bg-primary-950/30',
    green:  'bg-green-100 dark:bg-green-950/30',
    red:    'bg-red-100 dark:bg-red-950/30',
    blue:   'bg-blue-100 dark:bg-blue-950/30',
  };

  const barColors = {
    orange: shimmer ? 'progress-shimmer' : 'bg-primary-500',
    green:  'bg-green-500',
    red:    'bg-red-500',
    blue:   'bg-blue-500',
  };

  return (
    <div className={`w-full h-2 rounded-full ${trackColors[color] || trackColors.orange} overflow-hidden ${className}`}>
      <div
        className={`h-full rounded-full transition-all duration-500 ease-out ${barColors[color] || barColors.orange}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
