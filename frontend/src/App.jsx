import React, { useState, useEffect } from 'react';
import { Database, Settings, Sliders, AlertTriangle, Sparkles, Activity, BarChart2, Info } from 'lucide-react';
import { api } from './utils/api';
import FileUpload from './components/FileUpload';
import Dashboard from './components/Dashboard';
import Explainability from './components/Explainability';

// Query type → color, label, and description
const QUERY_TYPE_META = {
  ANALYTICS: { color: '#06b6d4', label: 'Analytics', desc: 'Answered via direct dataset computation — no LLM used.' },
  METADATA:  { color: '#a855f7', label: 'Metadata',  desc: 'Answered from the dataset summary cache.' },
  SEMANTIC:  { color: '#34d399', label: 'Semantic',  desc: 'Answered via hybrid vector retrieval + FLAN-T5.' },
  HYBRID:    { color: '#f59e0b', label: 'Hybrid',    desc: 'Answered via keyword + semantic retrieval + FLAN-T5.' },
};

function QueryTypeBadge({ type }) {
  if (!type) return null;
  const meta = QUERY_TYPE_META[type] || { color: '#9ca3af', label: type, desc: '' };
  return (
    <span
      title={meta.desc}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: '5px',
        padding: '3px 10px', borderRadius: '20px', fontSize: '0.75rem',
        fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase',
        background: `${meta.color}22`, border: `1px solid ${meta.color}55`,
        color: meta.color, cursor: 'default',
      }}
    >
      {type === 'ANALYTICS' && <BarChart2 size={12} />}
      {type === 'METADATA'  && <Database size={12} />}
      {(type === 'SEMANTIC' || type === 'HYBRID') && <Sparkles size={12} />}
      {meta.label}
    </span>
  );
}

function AnalyticsTable({ data, operation }) {
  if (!data) return null;

  // distribution or topN — show a mini bar table
  const rows = data.distribution || data.values?.map((v) => [v, '']) || null;
  if (rows && rows.length > 0) {
    const maxCount = Math.max(...rows.map((r) => r[1] || 0));
    return (
      <div style={{ overflowX: 'auto', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.06)' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
          <thead>
            <tr style={{ background: 'rgba(255,255,255,0.04)' }}>
              <th style={{ padding: '8px 14px', textAlign: 'left', color: 'var(--color-text-muted)' }}>Value</th>
              <th style={{ padding: '8px 14px', textAlign: 'right', color: 'var(--color-text-muted)' }}>Count</th>
              <th style={{ padding: '8px 14px', textAlign: 'left', color: 'var(--color-text-muted)', minWidth: '120px' }}>Bar</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 15).map(([val, count], i) => (
              <tr key={i} style={{ borderTop: '1px solid rgba(255,255,255,0.03)' }}>
                <td style={{ padding: '7px 14px', fontFamily: 'Fira Code, monospace' }}>{val}</td>
                <td style={{ padding: '7px 14px', textAlign: 'right', fontWeight: 600 }}>{count}</td>
                <td style={{ padding: '7px 14px' }}>
                  <div style={{
                    height: '6px', borderRadius: '3px',
                    background: 'var(--accent-cyan)',
                    width: `${maxCount > 0 ? (count / maxCount) * 100 : 0}%`,
                    minWidth: '4px', transition: 'width 0.5s ease-out'
                  }} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  // Simple numeric result — show as a stat card
  const numericValue = data.count ?? data.average ?? data.sum ?? data.value ?? null;
  if (numericValue !== null) {
    return (
      <div style={{
        display: 'inline-flex', alignItems: 'center', gap: '12px',
        padding: '14px 24px', borderRadius: '10px',
        background: 'rgba(6, 182, 212, 0.05)', border: '1px solid rgba(6, 182, 212, 0.2)'
      }}>
        <span style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--accent-cyan)' }}>
          {numericValue.toLocaleString?.() ?? numericValue}
        </span>
        {data.column && <span style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>({data.column})</span>}
      </div>
    );
  }

  return null;
}

export default function App() {
  const [stats, setStats]   = useState(null);
  const [isConnected, setIsConnected] = useState(false);

  // Q&A state
  const [query, setQuery]   = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null); // full API response
  const [error, setError]   = useState(null);

  // UI
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Advanced search params
  const [topK, setTopK]               = useState(5);
  const [semanticW, setSemanticW]     = useState(0.5);
  const [structureW, setStructureW]   = useState(0.3);
  const [parameterW, setParameterW]   = useState(0.2);
  const [model, setModel]             = useState('Xenova/flan-t5-base');
  const [temperature, setTemperature] = useState(0.1);
  const [maxTokens, setMaxTokens]     = useState(150);

  const fetchStats = async () => {
    try {
      const data = await api.getAnalytics();
      setStats(data);
      setIsConnected(true);
    } catch {
      setIsConnected(false);
    }
  };

  useEffect(() => {
    fetchStats();
    const t = setInterval(fetchStats, 5000);
    return () => clearInterval(t);
  }, []);

  const handleUploadSuccess = () => {
    fetchStats();
    setResult(null);
    setError(null);
  };

  const handleClearDB = async () => {
    try { await api.clearDatabase(); setResult(null); setError(null); fetchStats(); }
    catch (err) { setError('Database reset failed: ' + err.message); }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;

    if (!stats || stats.totalDocuments === 0) {
      setError('No documents indexed. Please upload a file first.');
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await api.query(
        query, topK,
        { semantic: parseFloat(semanticW), structure: parseFloat(structureW), parameter: parseFloat(parameterW) },
        { modelOverride: model, temperature: parseFloat(temperature), maxTokens: parseInt(maxTokens) }
      );
      setResult(response);
    } catch (err) {
      setError(err.message || 'An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const lowRelevance = result && result.relevanceScore !== undefined && result.relevanceScore < 0.30;
  const isAnalytics  = result?.queryType === 'ANALYTICS';
  const isMetadata   = result?.queryType === 'METADATA';

  return (
    <div style={{ paddingBottom: '60px' }}>
      {/* ── Header ────────────────────────────────────────────────────────── */}
      <header style={{
        borderBottom: '1px solid rgba(255,255,255,0.06)',
        background: 'rgba(10,11,16,0.85)', backdropFilter: 'blur(12px)',
        position: 'sticky', top: 0, zIndex: 100, padding: '16px 40px'
      }}>
        <div style={{ maxWidth: '1100px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              background: 'linear-gradient(135deg,var(--accent-purple),var(--accent-cyan))',
              color: 'white', width: '36px', height: '36px', borderRadius: '8px',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1.2rem'
            }}>Φ</div>
            <div>
              <h1 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Parser-Free Semantic QA</h1>
              <p style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                Dataset & Log Question Answering — Analytics · Semantic · Hybrid · Metadata
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div className="glass-panel" style={{ padding: '5px 12px', borderRadius: '20px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem' }}>
              <div className={`pulse-indicator ${isConnected ? '' : 'offline'}`} />
              <span>{isConnected ? 'Backend Online' : 'Backend Offline'}</span>
            </div>
            <a href="https://github.com/google-deepmind" target="_blank" rel="noreferrer" style={{ color: 'var(--color-text-muted)' }}>
              <svg height="20" width="20" viewBox="0 0 16 16" fill="currentColor">
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/>
              </svg>
            </a>
          </div>
        </div>
      </header>

      {/* ── Main Content ──────────────────────────────────────────────────── */}
      <div style={{ maxWidth: '1100px', margin: '40px auto 0', padding: '0 20px', display: 'flex', flexDirection: 'column', gap: '28px' }}>

        {/* Step 1: Upload */}
        <section>
          <h2 style={{ fontSize: '1.1rem', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ color: 'var(--accent-cyan)', fontWeight: 800 }}>01</span>
            Upload Dataset or Log File
            <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: 400, marginLeft: '8px' }}>
              Supported: CSV · TXT · JSON · LOG
            </span>
          </h2>
          <FileUpload onUploadSuccess={handleUploadSuccess} />
        </section>

        {/* Step 2: Q&A */}
        <section>
          <h2 style={{ fontSize: '1.1rem', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ color: 'var(--accent-purple)', fontWeight: 800 }}>02</span>
            Ask a Question
          </h2>

          <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '18px', padding: '24px' }}>

            {/* Query examples hint */}
            {stats?.totalDocuments > 0 && !result && (
              <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <span>Try:</span>
                {['How many records?', 'Most frequent Level?', 'What columns exist?', 'What exception occurred?'].map((ex) => (
                  <button
                    key={ex}
                    onClick={() => setQuery(ex)}
                    style={{
                      background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
                      color: 'var(--color-text-muted)', padding: '3px 10px', borderRadius: '20px',
                      fontSize: '0.78rem', cursor: 'pointer', transition: 'all 0.15s'
                    }}
                    onMouseOver={(e) => { e.target.style.background = 'rgba(147,51,234,0.1)'; e.target.style.color = 'white'; }}
                    onMouseOut={(e) => { e.target.style.background = 'rgba(255,255,255,0.04)'; e.target.style.color = 'var(--color-text-muted)'; }}
                  >
                    {ex}
                  </button>
                ))}
              </div>
            )}

            {/* Input form */}
            <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '12px' }}>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={stats?.totalDocuments > 0 ? 'Ask anything about the indexed data...' : 'Upload a dataset first...'}
                disabled={loading || !stats || stats.totalDocuments === 0}
                style={{
                  flex: 1, padding: '14px 18px', borderRadius: '10px',
                  background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-glow)',
                  color: 'white', fontSize: '1rem', outline: 'none',
                }}
              />
              <button
                type="submit"
                className="btn-primary"
                disabled={loading || !query.trim() || !stats || stats.totalDocuments === 0}
                style={{ padding: '0 28px', height: '50px', borderRadius: '10px', minWidth: '100px' }}
              >
                {loading ? 'Processing...' : 'Ask'}
              </button>
            </form>

            {/* ── Error ─────────────────────────────────────────────────── */}
            {error && (
              <div style={{
                padding: '14px 16px', borderRadius: '8px',
                background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)',
                color: '#f87171', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '10px'
              }}>
                <AlertTriangle size={18} />
                <b>Error:</b>&nbsp;{error}
              </div>
            )}

            {/* ── Answer ────────────────────────────────────────────────── */}
            {result && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {/* Header row: query type badge + relevance info */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <QueryTypeBadge type={result.queryType} />

                  {result.skippedLLM && (
                    <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                      ⚡ LLM bypassed
                    </span>
                  )}

                  {result.relevanceScore !== undefined && !isAnalytics && !isMetadata && (
                    <span style={{
                      fontSize: '0.75rem',
                      color: result.relevanceScore >= 0.5 ? '#34d399' : result.relevanceScore >= 0.3 ? '#f59e0b' : '#f87171'
                    }}>
                      Relevance: {(result.relevanceScore * 100).toFixed(0)}%
                    </span>
                  )}

                  {result.fromCache && (
                    <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>📦 from cache</span>
                  )}
                </div>

                {/* Low-relevance warning */}
                {lowRelevance && (
                  <div style={{
                    padding: '10px 14px', borderRadius: '8px', fontSize: '0.82rem',
                    background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)',
                    color: '#f59e0b', display: 'flex', gap: '8px', alignItems: 'flex-start'
                  }}>
                    <Info size={16} style={{ marginTop: '2px', flexShrink: 0 }} />
                    <span>
                      <b>Low relevance detected ({(result.relevanceScore * 100).toFixed(0)}%).</b> Retrieved records
                      may not directly answer your question. Consider rephrasing or checking if the data
                      contains relevant information.
                    </span>
                  </div>
                )}

                {/* Main answer text */}
                <div style={{
                  padding: '20px', borderRadius: '10px',
                  background: isAnalytics ? 'rgba(6,182,212,0.04)' : 'rgba(147,51,234,0.04)',
                  border: `1px solid ${isAnalytics ? 'rgba(6,182,212,0.18)' : 'rgba(147,51,234,0.18)'}`,
                  fontSize: '1rem', lineHeight: 1.6, color: 'white', whiteSpace: 'pre-line'
                }}>
                  {result.answer}
                </div>

                {/* Analytics visualization table */}
                {isAnalytics && result.analyticsData && (
                  <AnalyticsTable data={result.analyticsData} operation={result.analyticsOperation} />
                )}
              </div>
            )}
          </div>
        </section>

        {/* Capability notice */}
        <div className="glass-panel" style={{ padding: '14px 18px', borderLeft: '4px solid var(--accent-cyan)', background: 'rgba(6,182,212,0.02)' }}>
          <p style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)', lineHeight: 1.5 }}>
            💡 <b>Smart Query Routing:</b> The system automatically detects your intent.
            <b> Analytics</b> queries (count, average, highest) are computed directly from data — no LLM.
            <b> Metadata</b> queries (what columns?) use the schema cache.
            <b> Semantic/Hybrid</b> queries use two-stage retrieval + FLAN-T5 with hallucination protection.
          </p>
        </div>

        {/* Advanced / Explainability toggle */}
        <section>
          <button
            onClick={() => setShowAdvanced((v) => !v)}
            className="btn-secondary"
            style={{ width: '100%', justifyContent: 'center', gap: '8px', padding: '13px', borderRadius: '10px' }}
          >
            <Settings size={18} />
            {showAdvanced ? 'Hide Advanced Settings & Explainability' : 'Show Advanced Settings & Explainability'}
          </button>

          {showAdvanced && (
            <div style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '28px', animation: 'fadeIn 0.3s ease-out' }}>

              {/* Weight Sliders */}
              <div className="glass-panel" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
                <div>
                  <h4 style={{ fontSize: '1rem', color: 'var(--accent-cyan)', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Sliders size={15} /> Hybrid Embedding Weights
                  </h4>
                  <p style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginBottom: '14px' }}>
                    Default: Semantic 0.5, Structure 0.3, Parameter 0.2 (based on research-optimal scoring formula)
                  </p>
                  {[
                    { label: 'Semantic (content meaning)', val: semanticW, set: setSemanticW },
                    { label: 'Structure (token signature)', val: structureW, set: setStructureW },
                    { label: 'Parameter (IPs, IDs, timestamps)', val: parameterW, set: setParameterW },
                  ].map(({ label, val, set }) => (
                    <div key={label} className="slider-group">
                      <div className="slider-header">
                        <span style={{ fontSize: '0.82rem' }}>{label}</span>
                        <span style={{ fontWeight: 600 }}>{parseFloat(val).toFixed(1)}</span>
                      </div>
                      <input type="range" min="0" max="1" step="0.1" value={val} onChange={(e) => set(e.target.value)} />
                    </div>
                  ))}
                </div>

                <div>
                  <h4 style={{ fontSize: '1rem', color: 'var(--accent-purple)', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Activity size={15} /> Generation Config
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div>
                      <label style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', display: 'block', marginBottom: '4px' }}>Model</label>
                      <select value={model} onChange={(e) => setModel(e.target.value)}
                        style={{ width: '100%', padding: '8px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-glow)', color: 'white', borderRadius: '6px' }}>
                        <option value="Xenova/flan-t5-base">flan-t5-base (recommended)</option>
                        <option value="Xenova/flan-t5-small">flan-t5-small (faster)</option>
                      </select>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      {[
                        { label: 'Top-K', val: topK, set: setTopK, min: 1, max: 10, step: 1 },
                        { label: 'Max Tokens', val: maxTokens, set: setMaxTokens, min: 50, max: 300, step: 10 },
                      ].map(({ label, val, set, min, max, step }) => (
                        <div key={label}>
                          <label style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', display: 'block', marginBottom: '4px' }}>{label}</label>
                          <input type="number" min={min} max={max} step={step} value={val}
                            onChange={(e) => set(e.target.value)}
                            style={{ width: '100%', padding: '8px', background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-glow)', color: 'white', borderRadius: '6px' }} />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Analytics Dashboard */}
              <Dashboard stats={stats} onClearDB={handleClearDB} />

              {/* Explainability Panel */}
              <Explainability queryData={result?.queryType !== 'ANALYTICS' && result?.queryType !== 'METADATA' ? result : null} />
            </div>
          )}
        </section>
      </div>

      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>
    </div>
  );
}
