import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../utils/api';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  // ── Navigation ──────────────────────────────────────────────────────
  const [activePage, setActivePage] = useState('dashboard');

  // ── Theme ────────────────────────────────────────────────────────────
  const [darkMode, setDarkMode] = useState(() => {
    const stored = localStorage.getItem('logiq-dark');
    if (stored !== null) return stored === 'true';
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('logiq-dark', darkMode);
  }, [darkMode]);

  // ── Backend Stats ────────────────────────────────────────────────────
  const [stats, setStats] = useState(null);
  const [isConnected, setIsConnected] = useState(false);

  const fetchStats = useCallback(async () => {
    try {
      const data = await api.getAnalytics();
      setStats(data);
      setIsConnected(true);
    } catch {
      setIsConnected(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
    const t = setInterval(fetchStats, 5000);
    return () => clearInterval(t);
  }, [fetchStats]);

  // ── Chat / QA State ──────────────────────────────────────────────────
  const [chatHistory, setChatHistory] = useState([]); // [{role, content, meta}]
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Advanced query params
  const [topK, setTopK] = useState(5);
  const [semanticW, setSemanticW] = useState(0.5);
  const [structureW, setStructureW] = useState(0.3);
  const [parameterW, setParameterW] = useState(0.2);
  const [model, setModel] = useState('Xenova/flan-t5-base');
  const [temperature, setTemperature] = useState(0.1);
  const [maxTokens, setMaxTokens] = useState(150);

  const handleUploadSuccess = useCallback(() => {
    fetchStats();
  }, [fetchStats]);

  const handleClearDB = useCallback(async () => {
    try {
      await api.clearDatabase();
      setChatHistory([]);
      setError(null);
      fetchStats();
    } catch (err) {
      setError('Database reset failed: ' + err.message);
    }
  }, [fetchStats]);

  const handleSubmit = useCallback(async (queryText) => {
    const q = (queryText || query).trim();
    if (!q) return;
    if (!stats || stats.totalDocuments === 0) {
      setError('No documents indexed. Please upload a file first.');
      return;
    }

    // Add user message
    setChatHistory(prev => [...prev, { role: 'user', content: q, id: Date.now() }]);
    setQuery('');
    setLoading(true);
    setError(null);

    try {
      const response = await api.query(
        q, topK,
        { semantic: parseFloat(semanticW), structure: parseFloat(structureW), parameter: parseFloat(parameterW) },
        { modelOverride: model, temperature: parseFloat(temperature), maxTokens: parseInt(maxTokens) }
      );
      setChatHistory(prev => [...prev, {
        role: 'assistant',
        content: response.answer,
        meta: response,
        id: Date.now() + 1,
      }]);
    } catch (err) {
      setChatHistory(prev => [...prev, {
        role: 'error',
        content: err.message || 'An error occurred. Please try again.',
        id: Date.now() + 1,
      }]);
    } finally {
      setLoading(false);
    }
  }, [query, stats, topK, semanticW, structureW, parameterW, model, temperature, maxTokens]);

  const value = {
    // Navigation
    activePage, setActivePage,
    // Theme
    darkMode, setDarkMode,
    // Stats
    stats, isConnected, fetchStats,
    // Chat
    chatHistory, setChatHistory,
    query, setQuery,
    loading, error, setError,
    handleSubmit, handleUploadSuccess, handleClearDB,
    // Advanced params
    topK, setTopK,
    semanticW, setSemanticW,
    structureW, setStructureW,
    parameterW, setParameterW,
    model, setModel,
    temperature, setTemperature,
    maxTokens, setMaxTokens,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
