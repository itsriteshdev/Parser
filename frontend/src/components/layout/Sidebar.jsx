import React, { useState } from 'react';
import {
  LayoutDashboard, Upload, MessageSquare, BarChart3,
  Settings, ChevronLeft, ChevronRight, Moon, Sun,
  Zap, Activity, Menu, X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard',    icon: LayoutDashboard },
  { id: 'upload',    label: 'Dataset Upload', icon: Upload },
  { id: 'chat',      label: 'Semantic QA',  icon: MessageSquare },
  { id: 'analytics', label: 'Log Analytics', icon: BarChart3 },
  { id: 'settings',  label: 'Settings',     icon: Settings },
];

export default function Sidebar() {
  const { activePage, setActivePage, darkMode, setDarkMode, isConnected, stats } = useApp();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const docCount = stats?.totalDocuments || 0;

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* ── Logo ──────────────────────────────────────────────────── */}
      <div className={`flex items-center gap-3 px-4 py-5 border-b border-gray-100 dark:border-gray-800 ${collapsed ? 'justify-center' : ''}`}>
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center shadow-orange shrink-0">
          <Zap size={18} className="text-white" />
        </div>
        {!collapsed && (
          <div className="animate-fade-in overflow-hidden">
            <h1 className="text-base font-bold font-display text-ink dark:text-ink-inverted leading-tight">LogIQ</h1>
            <p className="text-[10px] text-ink-muted leading-tight">AI Log Analytics</p>
          </div>
        )}
      </div>

      {/* ── Nav Items ──────────────────────────────────────────────── */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activePage === id;
          return (
            <button
              key={id}
              onClick={() => { setActivePage(id); setMobileOpen(false); }}
              className={`w-full ${isActive ? 'nav-item-active' : 'nav-item'} ${collapsed ? 'justify-center px-2' : ''}`}
              title={collapsed ? label : undefined}
            >
              <Icon size={18} className="shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
              {!collapsed && isActive && (
                <span className="ml-auto w-1.5 h-1.5 rounded-full bg-primary-500 shrink-0" />
              )}
            </button>
          );
        })}
      </nav>

      {/* ── Status + Controls ──────────────────────────────────────── */}
      <div className="px-3 pb-4 space-y-2 border-t border-gray-100 dark:border-gray-800 pt-3">
        {/* Backend status */}
        {!collapsed && (
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-gray-50 dark:bg-gray-800/60 text-xs">
            <span className={`w-2 h-2 rounded-full shrink-0 animate-pulse-glow ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
            <span className="text-ink-muted truncate">{isConnected ? 'Backend Online' : 'Backend Offline'}</span>
            {isConnected && docCount > 0 && (
              <span className="ml-auto text-primary-500 font-semibold shrink-0">{docCount.toLocaleString()}</span>
            )}
          </div>
        )}

        {/* Theme + Collapse row */}
        <div className={`flex items-center gap-2 ${collapsed ? 'flex-col' : ''}`}>
          <button
            onClick={() => setDarkMode(v => !v)}
            className="nav-item flex-1 justify-center"
            title={darkMode ? 'Light mode' : 'Dark mode'}
          >
            {darkMode ? <Sun size={16} /> : <Moon size={16} />}
            {!collapsed && <span className="text-xs">{darkMode ? 'Light' : 'Dark'} Mode</span>}
          </button>

          <button
            onClick={() => setCollapsed(v => !v)}
            className="hidden lg:flex nav-item shrink-0 px-2"
            title={collapsed ? 'Expand' : 'Collapse'}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* ── Mobile Toggle ──────────────────────────────────────────── */}
      <button
        onClick={() => setMobileOpen(v => !v)}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 rounded-xl bg-white dark:bg-gray-800 shadow-card border border-gray-200 dark:border-gray-700 text-ink-muted hover:text-primary-500 transition-colors"
      >
        {mobileOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* ── Mobile Overlay ─────────────────────────────────────────── */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/30 backdrop-blur-sm animate-fade-in"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* ── Mobile Sidebar ─────────────────────────────────────────── */}
      <aside className={`
        lg:hidden fixed left-0 top-0 bottom-0 z-50 w-64
        bg-white dark:bg-gray-900 border-r border-gray-100 dark:border-gray-800
        sidebar-transition shadow-xl
        ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <SidebarContent />
      </aside>

      {/* ── Desktop Sidebar ────────────────────────────────────────── */}
      <aside className={`
        hidden lg:flex flex-col
        bg-white dark:bg-gray-900 border-r border-gray-100 dark:border-gray-800
        sidebar-transition shrink-0 sticky top-0 h-screen
        ${collapsed ? 'w-[68px]' : 'w-64'}
      `}>
        <SidebarContent />
      </aside>
    </>
  );
}
