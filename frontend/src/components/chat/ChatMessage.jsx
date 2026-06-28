import React from 'react';
import { Bot, User, AlertTriangle, Clock, Zap, Package } from 'lucide-react';
import { QueryTypeBadge } from '../ui/QueryTypeBadge';
import { ConfidenceBar } from './ConfidenceBar';
import { AnalyticsTable } from '../analytics/AnalyticsTable';

export function ChatMessage({ message }) {
  const { role, content, meta, id } = message;

  if (role === 'user') {
    return (
      <div className="flex items-end gap-2 justify-end animate-fade-in-up">
        <div className="chat-user-bubble">
          <p className="text-sm leading-relaxed whitespace-pre-line">{content}</p>
        </div>
        <div className="w-7 h-7 rounded-full bg-primary-500 flex items-center justify-center shrink-0 mb-1 shadow-orange">
          <User size={14} className="text-white" />
        </div>
      </div>
    );
  }

  if (role === 'error') {
    return (
      <div className="flex items-start gap-2 animate-fade-in-up">
        <div className="w-7 h-7 rounded-full bg-red-100 dark:bg-red-950/40 flex items-center justify-center shrink-0 mt-1">
          <AlertTriangle size={14} className="text-red-500" />
        </div>
        <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-2xl rounded-bl-sm px-4 py-3 max-w-[85%]">
          <p className="text-sm text-red-600 dark:text-red-400 font-medium">Error</p>
          <p className="text-sm text-red-500 dark:text-red-400 mt-1">{content}</p>
        </div>
      </div>
    );
  }

  // AI message
  const BYPASS_TYPES = new Set(['COUNT','AGGREGATION','COMPARISON','STATISTICS','CRITICAL_EVENT_ANALYSIS','TREND_ANALYSIS','ANALYTICS']);
  const isAnalytics  = BYPASS_TYPES.has(meta?.queryType);
  const isMetadata   = meta?.queryType === 'METADATA_SEARCH' || meta?.queryType === 'METADATA';
  const showConfidence = meta?.relevanceScore !== undefined && !isAnalytics && !isMetadata;

  return (
    <div className="flex items-start gap-2 animate-fade-in-up">
      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center shrink-0 mt-1 shadow-orange">
        <Bot size={14} className="text-white" />
      </div>

      <div className="chat-ai-bubble min-w-0 flex-1">
        {/* ── Meta row ─────────────────────────────────────── */}
        {meta && (
          <div className="flex flex-wrap items-center gap-2 mb-3">
            {meta.queryType && <QueryTypeBadge type={meta.queryType} />}

            {meta.skippedLLM && (
              <span className="flex items-center gap-1 text-xs text-ink-muted">
                <Zap size={10} className="text-yellow-500" /> LLM bypassed
              </span>
            )}

            {meta.fromCache && (
              <span className="flex items-center gap-1 text-xs text-ink-muted">
                <Package size={10} /> cached
              </span>
            )}

            {meta.latencyMs !== undefined && (
              <span className="ml-auto flex items-center gap-1 text-[11px] text-ink-subtle">
                <Clock size={10} /> {meta.latencyMs}ms
              </span>
            )}
          </div>
        )}

        {/* ── Confidence bar ────────────────────────────────── */}
        {showConfidence && (
          <ConfidenceBar score={meta.relevanceScore} className="mb-3" />
        )}

        {/* ── Low relevance warning ─────────────────────────── */}
        {showConfidence && meta.relevanceScore < 0.30 && (
          <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-yellow-50 dark:bg-yellow-950/20 border border-yellow-200 dark:border-yellow-800 mb-3">
            <AlertTriangle size={14} className="text-yellow-500 mt-0.5 shrink-0" />
            <p className="text-xs text-yellow-700 dark:text-yellow-400">
              Low relevance ({(meta.relevanceScore * 100).toFixed(0)}%). Consider rephrasing.
            </p>
          </div>
        )}

        {/* ── Answer text ───────────────────────────────────── */}
        <p className={`text-sm leading-relaxed text-ink dark:text-gray-200 whitespace-pre-line ${isAnalytics ? 'font-mono text-xs' : ''}`}>
          {content}
        </p>

        {/* ── Analytics table ───────────────────────────────── */}
        {meta?.analyticsData && (
          <div className="mt-3">
            <AnalyticsTable data={meta.analyticsData} queryType={meta.queryType} />
          </div>
        )}
      </div>
    </div>
  );
}
