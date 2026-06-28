import React from 'react';
import { Badge } from '../ui/Badge';

const SEVERITY_MAP = {
  ERROR: { variant: 'error',   dot: 'bg-red-500' },
  FATAL: { variant: 'error',   dot: 'bg-red-700' },
  WARN:  { variant: 'warn',    dot: 'bg-yellow-500' },
  WARNING: { variant: 'warn',  dot: 'bg-yellow-500' },
  INFO:  { variant: 'info',    dot: 'bg-blue-500' },
  DEBUG: { variant: 'debug',   dot: 'bg-purple-500' },
  TRACE: { variant: 'gray',    dot: 'bg-gray-400' },
};

export function LogCard({ log, index }) {
  const level = (log.level || 'INFO').toUpperCase();
  const sev = SEVERITY_MAP[level] || SEVERITY_MAP.INFO;

  return (
    <div className="flex items-start gap-3 p-3 rounded-xl border border-gray-100 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-primary-200 dark:hover:border-primary-800 transition-all duration-150 group animate-fade-in-up" style={{ animationDelay: `${index * 40}ms` }}>
      {/* Severity dot */}
      <div className={`w-2 h-2 rounded-full mt-2 shrink-0 ${sev.dot} animate-pulse-slow`} />

      <div className="flex-1 min-w-0">
        {/* Top row */}
        <div className="flex items-center gap-2 flex-wrap mb-1">
          <Badge variant={sev.variant}>{level}</Badge>
          {log.component && (
            <span className="text-xs font-mono text-ink-muted bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded">
              {log.component}
            </span>
          )}
          {log.severityScore !== undefined && (
            <span className="ml-auto text-xs text-ink-subtle shrink-0">
              score: <span className="text-red-500 font-semibold">{log.severityScore}</span>
            </span>
          )}
        </div>

        {/* Log text */}
        <p className="text-sm text-ink dark:text-gray-200 font-mono leading-relaxed truncate" title={log.text}>
          {log.text}
        </p>

        {/* Timestamp */}
        {log.timestamp && (
          <p className="text-[11px] text-ink-subtle mt-1">{log.timestamp}</p>
        )}
      </div>
    </div>
  );
}
