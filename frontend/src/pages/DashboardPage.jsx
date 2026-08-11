import React, { useState } from 'react';
import { Database, FileText, BarChart2, MessageSquare, Terminal, HelpCircle, ArrowRight, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Stat } from '../components/ui/Stat';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { QueryTypeBadge } from '../components/ui/QueryTypeBadge';
import AIAnomalyDetector from '../components/AIAnomalyDetector';

export default function DashboardPage() {
  const { stats, setActivePage, chatHistory, handleSubmit, isConnected } = useApp();
  const [activeTab, setActiveTab] = useState('overview');

  const totalDocs = stats?.totalDocuments || 0;
  const totalFiles = stats?.filesIndexed?.length || 0;
  const dimensions = stats?.embeddingDimensions?.hybrid || 1152;
  const queriesRun = chatHistory.filter(h => h.role === 'user').length;

  const quickStartSteps = [
    {
      step: '01',
      title: 'Upload Dataset',
      desc: 'Drag & drop a CSV, LOG, JSON, or TXT file to index logs.',
      action: 'Go to Upload',
      icon: Upload,
      page: 'upload'
    },
    {
      step: '02',
      title: 'Analyze Patterns',
      desc: 'Inspect parsed tokens, patterns, and token classification distributions.',
      action: 'Go to Analytics',
      icon: BarChart2,
      page: 'analytics'
    },
    {
      step: '03',
      title: 'Ask Questions',
      desc: 'Execute hybrid searches, semantic queries, or root-cause queries.',
      action: 'Start Querying',
      icon: MessageSquare,
      page: 'chat'
    }
  ];

  const recentUserQueries = chatHistory
    .filter(msg => msg.role === 'user')
    .slice(-4)
    .reverse();

  // Find assistant responses matching those queries
  const getResponseForQuery = (queryText) => {
    const idx = chatHistory.findIndex(msg => msg.role === 'user' && msg.content === queryText);
    if (idx !== -1 && chatHistory[idx + 1] && chatHistory[idx + 1].role === 'assistant') {
      return chatHistory[idx + 1].meta;
    }
    return null;
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-fade-in">
      {/* ── Hero Section ────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-hero text-white p-6 sm:p-8 shadow-orange-lg">
        {/* Background glow effects */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-white/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 w-60 h-60 bg-white/5 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 max-w-2xl">
          <Badge variant="orange" className="bg-white/20 text-white border-white/30 backdrop-blur-md mb-3">
            v1.2.0 • Parser-Free RAG
          </Badge>
          <h2 className="text-2xl sm:text-4xl font-bold font-display leading-tight">
            Next-Gen AI Log Analytics & Smart Semantic QA
          </h2>
          <p className="text-white/80 text-sm sm:text-base mt-2 leading-relaxed">
            Upload raw log entries or structured datasets. LogIQ automatically tokenizes, vectors-embeds, and uses hybrid keyword-semantic scoring with 11-intent routing to answer complex root-cause queries without prior parsing.
          </p>

          <div className="flex flex-wrap gap-3 mt-6">
            <button
              onClick={() => setActivePage('chat')}
              className="px-5 py-2.5 rounded-xl bg-white text-primary-600 font-semibold hover:bg-orange-50 active:scale-95 transition-all duration-150 shadow-md font-display text-sm flex items-center gap-2"
            >
              <MessageSquare size={16} /> Launch QA Chat
            </button>
            <button
              onClick={() => setActivePage('upload')}
              className="px-5 py-2.5 rounded-xl bg-primary-600/30 hover:bg-primary-600/40 text-white border border-white/20 backdrop-blur-sm font-semibold active:scale-95 transition-all duration-150 font-display text-sm flex items-center gap-2"
            >
              <Upload size={16} /> Ingest Logs
            </button>
          </div>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex gap-2 p-1 bg-gray-150 dark:bg-gray-800/80 rounded-2xl w-fit border border-gray-200/50 dark:border-gray-700/50 backdrop-blur-md">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2 text-xs font-semibold rounded-xl transition-all duration-150 ${
            activeTab === 'overview'
              ? 'bg-white dark:bg-gray-700 shadow-sm text-primary-500 font-bold'
              : 'text-ink-muted hover:text-ink hover:bg-gray-100/50 dark:hover:bg-gray-700/30'
          }`}
        >
          System Overview
        </button>
        <button
          onClick={() => setActiveTab('anomaly')}
          className={`px-4 py-2 text-xs font-semibold rounded-xl transition-all duration-150 ${
            activeTab === 'anomaly'
              ? 'bg-white dark:bg-gray-700 shadow-sm text-primary-500 font-bold'
              : 'text-ink-muted hover:text-ink hover:bg-gray-100/50 dark:hover:bg-gray-700/30'
          }`}
        >
          AI Anomaly Detection
        </button>
      </div>

      {activeTab === 'overview' ? (
        <>
          {/* ── KPI Stats ───────────────────────────────────────────── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Stat
              icon={Database}
              label="Documents Indexed"
              value={totalDocs.toLocaleString()}
              sub={totalDocs > 0 ? "Vector database populated" : "No documents indexed"}
              color="orange"
            />
            <Stat
              icon={FileText}
              label="Files Loaded"
              value={totalFiles.toLocaleString()}
              sub={totalFiles > 0 ? `${totalFiles} active files` : "Waiting for files"}
              color="blue"
            />
            <Stat
              icon={BarChart2}
              label="Embedding Dimensions"
              value={totalDocs > 0 ? dimensions : 0}
              sub="Hybrid signature shape"
              color="purple"
            />
            <Stat
              icon={MessageSquare}
              label="Queries Processed"
              value={queriesRun}
              sub="Session total count"
              color="green"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* ── Left/Middle: Recent Queries & Quick Start ───────────── */}
            <div className="lg:col-span-2 space-y-6">
              {/* Quick Start Guide */}
              <Card>
                <CardHeader>
                  <h3 className="section-title">Get Started with LogIQ</h3>
                </CardHeader>
                <CardBody className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {quickStartSteps.map(step => {
                    const Icon = step.icon;
                    return (
                      <div key={step.step} className="flex flex-col h-full justify-between p-4 rounded-2xl bg-gray-50 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800 hover:border-primary-100 dark:hover:border-primary-900/30 transition-colors">
                        <div>
                          <div className="flex justify-between items-start">
                            <span className="text-2xl font-bold font-display text-primary-200 dark:text-gray-700 leading-none">{step.step}</span>
                            <Icon size={18} className="text-primary-500" />
                          </div>
                          <h4 className="font-semibold text-sm text-ink dark:text-gray-200 mt-3">{step.title}</h4>
                          <p className="text-xs text-ink-muted mt-1 leading-relaxed">{step.desc}</p>
                        </div>
                        <button
                          onClick={() => setActivePage(step.page)}
                          className="text-xs font-semibold text-primary-500 hover:text-primary-600 flex items-center gap-1 mt-4 transition-colors group"
                        >
                          {step.action}
                          <ArrowRight size={12} className="group-hover:translate-x-0.5 transition-transform" />
                        </button>
                      </div>
                    );
                  })}
                </CardBody>
              </Card>

              {/* Recent Queries */}
              <Card>
                <CardHeader className="flex items-center justify-between">
                  <h3 className="section-title">Recent Session Queries</h3>
                  {queriesRun > 0 && (
                    <button
                      onClick={() => setActivePage('chat')}
                      className="text-xs font-semibold text-primary-500 hover:underline"
                    >
                      View full history
                    </button>
                  )}
                </CardHeader>
                <CardBody className="space-y-3">
                  {recentUserQueries.length === 0 ? (
                    <div className="text-center py-6 text-ink-muted text-sm">
                      <HelpCircle size={28} className="mx-auto mb-2 text-ink-subtle opacity-70" />
                      No queries submitted in this session yet.
                    </div>
                  ) : (
                    recentUserQueries.map((q, idx) => {
                      const meta = getResponseForQuery(q.content);
                      return (
                        <div
                          key={idx}
                          onClick={() => handleSubmit(q.content).then(() => setActivePage('chat'))}
                          className="flex items-center justify-between gap-4 p-3 rounded-xl border border-gray-100 dark:border-gray-800 hover:bg-primary-50/20 dark:hover:bg-primary-950/10 cursor-pointer transition-colors group"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-ink dark:text-gray-300 truncate group-hover:text-primary-500 transition-colors">
                              "{q.content}"
                            </p>
                            {meta && (
                              <div className="flex items-center gap-2 mt-1">
                                <QueryTypeBadge type={meta.queryType} />
                                {meta.relevanceScore !== undefined && (
                                  <span className="text-[10px] text-ink-subtle">
                                    relevance: {(meta.relevanceScore * 100).toFixed(0)}%
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                          <ArrowRight size={14} className="text-ink-subtle opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />
                        </div>
                      );
                    })
                  )}
                </CardBody>
              </Card>
            </div>

            {/* ── Right: System Health & Ingestion Info ───────────────── */}
            <div className="space-y-6">
              {/* Engine capabilities status */}
              <Card>
                <CardHeader>
                  <h3 className="section-title">Smart Engine Routing</h3>
                </CardHeader>
                <CardBody className="space-y-3.5">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-ink dark:text-gray-200">LLM-bypass Engine</span>
                      <span className="text-green-500 font-semibold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" /> Active
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-muted leading-relaxed">
                      Direct math computations & aggregations (Count, Aggregation, Critical Event, Trends, Timeline, Log Search) bypassed directly without LLM latency.
                    </p>
                  </div>

                  <div className="space-y-1 pt-3 border-t border-gray-100 dark:border-gray-800">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-ink dark:text-gray-200">LLM-powered Generation</span>
                      <span className="text-primary-500 font-semibold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary-500" /> Standby
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-muted leading-relaxed">
                      Contextual RAG pipeline using FLAN-T5-base for semantic summary, root cause, and hybrid natural language reasoning.
                    </p>
                  </div>
                </CardBody>
              </Card>

              {/* System Environment */}
              <Card>
                <CardHeader>
                  <h3 className="section-title">Platform Information</h3>
                </CardHeader>
                <CardBody className="space-y-3 text-xs">
                  <div className="flex justify-between items-center py-1.5 border-b border-gray-50 dark:border-gray-800/60">
                    <span className="text-ink-muted">Connection Status</span>
                    <span className={`font-semibold ${isConnected ? 'text-green-500' : 'text-red-500'}`}>
                      {isConnected ? 'Connected' : 'Offline'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-1.5 border-b border-gray-50 dark:border-gray-800/60">
                    <span className="text-ink-muted">Local Time</span>
                    <span className="font-mono text-ink dark:text-gray-300">21:24 PM</span>
                  </div>
                  <div className="flex justify-between items-center py-1.5 border-b border-gray-50 dark:border-gray-800/60">
                    <span className="text-ink-muted">Active Model</span>
                    <span className="font-mono bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded text-[10px] text-purple-600 dark:text-purple-400">
                      flan-t5-base
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-1.5">
                    <span className="text-ink-muted">Vector DB</span>
                    <span className="font-mono text-ink dark:text-gray-300">In-Memory HNSW</span>
                  </div>
                </CardBody>
              </Card>
            </div>
          </div>
        </>
      ) : (
        <AIAnomalyDetector />
      )}
    </div>
  );
}
