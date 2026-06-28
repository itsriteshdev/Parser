import React from 'react';

const iconBg = {
  orange: 'bg-primary-100 dark:bg-primary-950/30 text-primary-600 dark:text-primary-400',
  blue:   'bg-blue-100 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400',
  green:  'bg-green-100 dark:bg-green-950/30 text-green-600 dark:text-green-400',
  purple: 'bg-purple-100 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400',
  red:    'bg-red-100 dark:bg-red-950/30 text-red-600 dark:text-red-400',
  gray:   'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400',
};

export function Stat({ icon: Icon, label, value, sub, color = 'orange', className = '' }) {
  return (
    <div className={`stat-card ${className}`}>
      {Icon && (
        <div className={`p-3 rounded-xl shrink-0 ${iconBg[color] || iconBg.orange}`}>
          <Icon size={22} />
        </div>
      )}
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{label}</p>
        <p className="text-2xl font-bold font-display text-ink dark:text-ink-inverted mt-0.5 leading-none">{value}</p>
        {sub && <p className="text-xs text-ink-subtle mt-1">{sub}</p>}
      </div>
    </div>
  );
}
