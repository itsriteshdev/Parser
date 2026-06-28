import React from 'react';
import { Bell, Search, ChevronRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';

const PAGE_LABELS = {
  dashboard: 'Dashboard',
  upload:    'Dataset Upload',
  chat:      'Semantic QA',
  analytics: 'Log Analytics',
  settings:  'Settings',
};

const PAGE_DESCRIPTIONS = {
  dashboard: 'System overview and recent activity',
  upload:    'Ingest log files and datasets',
  chat:      'Ask questions about your indexed data',
  analytics: 'Explore log patterns and severity',
  settings:  'Configure models and preferences',
};

export default function TopBar() {
  const { activePage, setActivePage } = useApp();

  return (
    <header className="sticky top-0 z-30 bg-white/80 dark:bg-gray-900/80 backdrop-blur-md border-b border-gray-100 dark:border-gray-800 px-6 py-3.5">
      <div className="flex items-center justify-between gap-4">
        {/* ── Breadcrumb ─────────────────────────────────────────── */}
        <div className="flex items-center gap-2 min-w-0">
          {/* Spacer for mobile toggle button */}
          <div className="lg:hidden w-10 shrink-0" />

          <div className="flex items-center gap-1.5 text-sm text-ink-muted">
            <span className="hidden sm:inline">LogIQ</span>
            <ChevronRight size={14} className="hidden sm:inline shrink-0" />
            <span className="font-semibold text-ink dark:text-ink-inverted truncate">
              {PAGE_LABELS[activePage]}
            </span>
          </div>

          <span className="hidden md:block text-ink-subtle text-sm ml-3 truncate">
            — {PAGE_DESCRIPTIONS[activePage]}
          </span>
        </div>

        {/* ── Right Controls ──────────────────────────────────────── */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Quick search chip → routes to chat */}
          <button
            onClick={() => setActivePage('chat')}
            className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700
                       bg-gray-50 dark:bg-gray-800 text-ink-muted text-sm hover:border-primary-300 hover:text-primary-500
                       transition-all duration-150"
          >
            <Search size={14} />
            <span className="hidden md:inline">Ask a question…</span>
            <kbd className="hidden lg:inline ml-1 px-1.5 py-0.5 rounded text-[10px] bg-gray-200 dark:bg-gray-700 font-mono">⌘K</kbd>
          </button>

          {/* Notification bell (decorative) */}
          <button className="p-2 rounded-xl text-ink-muted hover:text-primary-500 hover:bg-primary-50 dark:hover:bg-primary-950/20 transition-all duration-150">
            <Bell size={18} />
          </button>

          {/* Avatar */}
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-white text-xs font-bold shrink-0 shadow-orange">
            AI
          </div>
        </div>
      </div>
    </header>
  );
}
