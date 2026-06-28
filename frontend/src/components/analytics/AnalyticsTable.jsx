import React from 'react';

export function AnalyticsTable({ data, queryType }) {
  if (!data) return null;

  // Critical Event Analysis — ranking by severity score
  if (queryType === 'CRITICAL_EVENT_ANALYSIS' && data.events) {
    const maxScore = Math.max(...data.events.map(e => e.severityScore || 0));
    return (
      <div className="overflow-x-auto rounded-xl border border-red-100 dark:border-red-900/30 mt-3">
        <table className="analytics-table">
          <thead>
            <tr className="bg-red-50/50 dark:bg-red-950/20">
              <th className="py-2.5 px-3 text-red-700 dark:text-red-400">#</th>
              <th className="py-2.5 px-3 text-red-700 dark:text-red-400">Level</th>
              <th className="py-2.5 px-3 text-red-700 dark:text-red-400">Component</th>
              <th className="py-2.5 px-3 text-red-700 dark:text-red-400">Event</th>
              <th className="py-2.5 px-3 text-red-700 dark:text-red-400 text-right">Severity</th>
            </tr>
          </thead>
          <tbody>
            {data.events.map((evt, i) => {
              const level = evt.level?.toUpperCase() || 'INFO';
              const isError = level === 'ERROR' || level === 'FATAL';
              const isWarn = level === 'WARN' || level === 'WARNING';
              const lvlColor = isError
                ? 'bg-red-50 text-red-600 dark:bg-red-950/30 dark:text-red-400'
                : isWarn
                ? 'bg-yellow-50 text-yellow-600 dark:bg-yellow-950/30 dark:text-yellow-400'
                : 'bg-blue-50 text-blue-600 dark:bg-blue-950/30 dark:text-blue-400';
              const pct = maxScore > 0 ? (evt.severityScore / maxScore) * 100 : 0;
              return (
                <tr key={i} className="hover:bg-red-500/5 dark:hover:bg-red-500/5">
                  <td className="py-2 px-3 text-xs text-ink-subtle">{i + 1}</td>
                  <td className="py-2 px-3">
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider ${lvlColor}`}>
                      {level}
                    </span>
                  </td>
                  <td className="py-2 px-3 font-mono text-xs text-purple-600 dark:text-purple-400">{evt.component || '?'}</td>
                  <td className="py-2 px-3 text-xs max-w-[280px] overflow-hidden text-overflow-ellipsis truncate text-ink dark:text-gray-300" title={evt.text}>
                    {evt.text}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <div className="flex items-center gap-2 justify-end">
                      <div className="w-12 h-1.5 rounded-full bg-red-100 dark:bg-red-950/30 overflow-hidden">
                        <div className="h-full bg-red-500 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="font-bold text-red-500 text-xs">{evt.severityScore}</span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  // Trend Analysis / Aggregation — ranking table
  if (data.ranking && data.ranking.length > 0) {
    const accentColors = {
      TREND_ANALYSIS: 'bg-orange-500',
      AGGREGATION: 'bg-blue-500',
      COMPARISON: 'bg-sky-500',
      COUNT: 'bg-cyan-500',
      STATISTICS: 'bg-indigo-500',
    };
    const colorClass = accentColors[queryType] || 'bg-primary-500';
    const maxCount = Math.max(...data.ranking.map(r => r.count || r.issueCount || 0));

    return (
      <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-gray-800 mt-3">
        <table className="analytics-table">
          <thead>
            <tr>
              <th className="w-8">#</th>
              <th>Pattern / Entity</th>
              <th className="text-right w-20">Count</th>
              <th className="w-28">Bar</th>
            </tr>
          </thead>
          <tbody>
            {data.ranking.slice(0, 12).map((row, i) => {
              const val = row.value ?? row.component ?? row.pattern ?? '';
              const cnt = row.count ?? row.issueCount ?? 0;
              const pct = maxCount > 0 ? (cnt / maxCount) * 100 : 0;
              return (
                <tr key={i}>
                  <td className="text-ink-subtle text-xs">{i + 1}</td>
                  <td className="font-mono text-xs max-w-[280px] overflow-hidden text-overflow-ellipsis truncate" title={val}>
                    {val}
                  </td>
                  <td className="text-right font-bold text-primary-500 text-xs">{cnt.toLocaleString()}</td>
                  <td>
                    <div className="w-full h-1.5 rounded-full bg-gray-100 dark:bg-gray-700 overflow-hidden">
                      <div className={`h-full rounded-full transition-all duration-500 ${colorClass}`} style={{ width: `${pct}%` }} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  // distribution or topN array
  const rows = data.distribution || (data.values?.map ? data.values.map((v) => [v, '']) : null);
  if (rows && rows.length > 0) {
    const maxCount = Math.max(...rows.map((r) => r[1] || 0));
    return (
      <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-gray-800 mt-3">
        <table className="analytics-table">
          <thead>
            <tr>
              <th>Value</th>
              <th className="text-right w-20">Count</th>
              <th className="w-28">Bar</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 15).map(([val, count], i) => (
              <tr key={i}>
                <td className="font-mono text-xs truncate max-w-[280px]" title={val}>{val}</td>
                <td className="text-right font-semibold text-xs">{count}</td>
                <td>
                  <div className="w-full h-1.5 rounded-full bg-gray-100 dark:bg-gray-700 overflow-hidden">
                    <div className="h-full bg-primary-500 rounded-full" style={{ width: `${maxCount > 0 ? (count / maxCount) * 100 : 0}%` }} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  // Simple numeric result — stat card
  const numericValue = data.count ?? data.average ?? data.sum ?? data.value ?? null;
  if (numericValue !== null) {
    return (
      <div className="inline-flex items-center gap-3 px-4 py-3 rounded-xl bg-primary-50 dark:bg-orange-950/20 border border-primary-100 dark:border-primary-900/30 mt-3">
        <span className="text-2xl font-bold font-display text-primary-500 leading-none">
          {numericValue.toLocaleString?.() ?? numericValue}
        </span>
        {data.label && <span className="text-xs text-ink-muted leading-tight">{data.label}</span>}
      </div>
    );
  }

  return null;
}
