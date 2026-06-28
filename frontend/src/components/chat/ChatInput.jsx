import React, { useRef, useState } from 'react';
import { Send, Sparkles, ChevronDown, ChevronUp, Settings2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';

const SUGGESTED = [
  'How many ERROR logs?',
  'Which component had the most errors?',
  'Top 5 critical events',
  'Most common warning pattern',
  'Show WARN logs from DataNode',
  'Component failure trends',
  'Summarize all errors',
  'What caused the most failures?',
];

export function ChatInput({ showSuggestions = true }) {
  const { query, setQuery, loading, handleSubmit, stats, setActivePage } = useApp();
  const [showAdvanced, setShowAdvanced] = useState(false);
  const textareaRef = useRef(null);
  const hasData = stats && stats.totalDocuments > 0;

  const onSubmit = (e) => {
    e.preventDefault();
    if (!query.trim() || loading) return;
    handleSubmit(query);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSubmit(e);
    }
  };

  const handleSuggestion = (text) => {
    if (!hasData) { setActivePage('upload'); return; }
    handleSubmit(text);
  };

  return (
    <div className="border-t border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 px-4 py-3">
      {/* ── Suggested questions ──────────────────────────────── */}
      {showSuggestions && !loading && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {SUGGESTED.slice(0, 4).map(s => (
            <button
              key={s}
              onClick={() => handleSuggestion(s)}
              className="chip text-xs"
            >
              <Sparkles size={10} className="text-primary-500" />
              {s}
            </button>
          ))}
        </div>
      )}

      {/* ── Input form ───────────────────────────────────────── */}
      <form onSubmit={onSubmit} className="flex items-end gap-2">
        <textarea
          ref={textareaRef}
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          rows={1}
          placeholder={hasData ? 'Ask anything about the indexed data… (Enter to send)' : 'Upload a dataset first to start asking questions…'}
          disabled={loading || !hasData}
          className="input-base resize-none min-h-[46px] max-h-32 py-3 leading-relaxed"
          style={{ height: 'auto' }}
          onInput={e => {
            e.target.style.height = 'auto';
            e.target.style.height = Math.min(e.target.scrollHeight, 128) + 'px';
          }}
        />

        <button
          type="submit"
          disabled={loading || !query.trim() || !hasData}
          className="btn-primary shrink-0 h-[46px] px-4 rounded-xl"
        >
          {loading ? (
            <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          ) : (
            <Send size={16} />
          )}
        </button>
      </form>

      {/* ── Status line ──────────────────────────────────────── */}
      <p className="text-[11px] text-ink-subtle mt-1.5 text-center">
        {loading ? (
          <span className="text-primary-500 animate-pulse">Processing query with 11-intent routing…</span>
        ) : hasData ? (
          <span>{stats.totalDocuments.toLocaleString()} records indexed · Shift+Enter for newline</span>
        ) : (
          <span>
            No data indexed ·{' '}
            <button onClick={() => setActivePage('upload')} className="text-primary-500 hover:underline">
              Upload a dataset
            </button>
          </span>
        )}
      </p>
    </div>
  );
}
