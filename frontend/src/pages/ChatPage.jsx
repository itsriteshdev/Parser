import React, { useState, useEffect, useRef } from 'react';
import { Settings2, Sliders, Activity, Info, AlertTriangle, Compass, Bot, Sparkles, Terminal, ChevronRight, HelpCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ChatMessage } from '../components/chat/ChatMessage';
import { ChatInput } from '../components/chat/ChatInput';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import Explainability from '../components/Explainability';

export default function ChatPage() {
  const {
    chatHistory, loading, stats, activePage,
    // Advanced config
    topK, setTopK,
    semanticW, setSemanticW,
    structureW, setStructureW,
    parameterW, setParameterW,
    model, setModel,
    temperature, setTemperature,
    maxTokens, setMaxTokens,
  } = useApp();

  const [showConfig, setShowConfig] = useState(true);
  const messagesEndRef = useRef(null);

  // Auto-scroll to bottom of chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, loading]);

  const hasData = stats && stats.totalDocuments > 0;

  // Get last assistant message's queryData for explainability
  const lastAssistantMessage = [...chatHistory]
    .reverse()
    .find(msg => msg.role === 'assistant');
  const explainabilityData = lastAssistantMessage?.meta;

  return (
    <div className="h-[calc(100vh-68px-3.5rem)] flex flex-col lg:flex-row gap-6 animate-fade-in relative">
      {/* ── Main Chat Area ────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col h-full bg-white dark:bg-gray-900 rounded-3xl border border-gray-100 dark:border-gray-800 overflow-hidden shadow-card">
        {/* Chat header */}
        <div className="px-6 py-3 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot size={18} className="text-primary-500" />
            <div>
              <h3 className="text-sm font-bold text-ink dark:text-gray-200">Semantic QA Agent</h3>
              <p className="text-[10px] text-ink-muted">FLAN-T5-base Hybrid Retriever</p>
            </div>
          </div>
          <button
            onClick={() => setShowConfig(v => !v)}
            className={`p-1.5 rounded-lg border transition-all flex items-center gap-1.5 text-xs font-semibold
              ${showConfig
                ? 'bg-primary-50 dark:bg-orange-950/20 border-primary-200 dark:border-primary-800 text-primary-600 dark:text-primary-400'
                : 'border-gray-200 dark:border-gray-700 text-ink-muted hover:text-ink'
              }
            `}
          >
            <Settings2 size={14} />
            <span>Inspector</span>
          </button>
        </div>

        {/* Messages list */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {chatHistory.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto">
              <div className="w-12 h-12 rounded-2xl bg-primary-50 dark:bg-orange-950/20 text-primary-500 flex items-center justify-center mb-4">
                <Sparkles size={22} className="animate-pulse" />
              </div>
              <h4 className="text-sm font-bold text-ink dark:text-gray-200">AI Assistant Ready</h4>
              <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                {hasData
                  ? 'Submit log analysis queries using natural language. The router will determine if direct analytics or root-cause summary reasoning is needed.'
                  : 'Ingest a log dataset to begin questioning.'
                }
              </p>
            </div>
          ) : (
            chatHistory.map((msg, i) => (
              <ChatMessage key={msg.id || i} message={msg} />
            ))
          )}

          {/* Loading state indicator */}
          {loading && (
            <div className="flex items-start gap-2 animate-pulse">
              <div className="w-7 h-7 rounded-full bg-primary-100 dark:bg-orange-950/20 flex items-center justify-center shrink-0 mt-1">
                <LoaderIcon />
              </div>
              <div className="chat-ai-bubble bg-gray-50/50 dark:bg-gray-800/40">
                <div className="flex items-center gap-1.5 py-1">
                  <span className="w-1.5 h-1.5 bg-primary-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-1.5 h-1.5 bg-primary-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-1.5 h-1.5 bg-primary-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <ChatInput showSuggestions={chatHistory.length === 0} />
      </div>

      {/* ── Advanced Inspector / Settings panel ───────────────────── */}
      {showConfig && (
        <div className="w-full lg:w-96 shrink-0 flex flex-col h-[500px] lg:h-full gap-4 overflow-y-auto">
          {/* Embedding Weights */}
          <Card>
            <CardHeader className="py-3">
              <h4 className="text-xs font-bold font-display text-primary-500 flex items-center gap-1.5">
                <Sliders size={13} />
                Embedding Weights Config
              </h4>
            </CardHeader>
            <CardBody className="space-y-4">
              <p className="text-[10px] text-ink-muted leading-relaxed">
                Tune the hybrid vector scores. Research suggests Semantic: 0.5, Structure: 0.3, Parameter: 0.2.
              </p>

              {[
                { label: 'Semantic (content meaning)', val: semanticW, set: setSemanticW },
                { label: 'Structure (pattern signature)', val: structureW, set: setStructureW },
                { label: 'Parameter (IDs, metrics, IPs)', val: parameterW, set: setParameterW },
              ].map(({ label, val, set }) => (
                <div key={label} className="slider-group">
                  <div className="slider-header text-xs">
                    <span className="text-ink dark:text-gray-300 font-medium">{label}</span>
                    <span className="font-bold text-primary-500 font-mono">{parseFloat(val).toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.1"
                    value={val}
                    onChange={(e) => set(e.target.value)}
                    className="w-full"
                  />
                </div>
              ))}
            </CardBody>
          </Card>

          {/* Model Config */}
          <Card>
            <CardHeader className="py-3">
              <h4 className="text-xs font-bold font-display text-primary-500 flex items-center gap-1.5">
                <Activity size={13} />
                Generation Options
              </h4>
            </CardHeader>
            <CardBody className="space-y-3">
              <div>
                <label className="text-[10px] text-ink-muted block mb-1">Target RAG Model</label>
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs rounded-xl px-3 py-2 text-ink dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-primary-500"
                >
                  <option value="Xenova/flan-t5-base">flan-t5-base (recommended)</option>
                  <option value="Xenova/flan-t5-small">flan-t5-small (low latency)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-ink-muted block mb-1">Retrieval Top-K</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={topK}
                    onChange={(e) => setTopK(e.target.value)}
                    className="w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs rounded-xl px-3 py-2 text-ink dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-ink-muted block mb-1">Max Tokens</label>
                  <input
                    type="number"
                    min={50}
                    max={300}
                    value={maxTokens}
                    onChange={(e) => setMaxTokens(e.target.value)}
                    className="w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs rounded-xl px-3 py-2 text-ink dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-primary-500"
                  />
                </div>
              </div>
            </CardBody>
          </Card>

          {/* Explainability / Inspector panel (if query is processed) */}
          <div className="flex-1 min-h-[300px]">
            {explainabilityData ? (
              <div className="space-y-4">
                <Card>
                  <CardHeader className="py-3 flex items-center justify-between">
                    <h4 className="text-xs font-bold font-display text-primary-500 flex items-center gap-1.5">
                      <Compass size={13} />
                      Semantic In-depth Match
                    </h4>
                    <span className="text-[10px] font-mono text-ink-subtle">
                      type: {explainabilityData.queryType}
                    </span>
                  </CardHeader>
                  <CardBody className="p-0">
                    {/* Explainability component from project root */}
                    <div className="max-h-[400px] overflow-y-auto text-xs px-4 py-3">
                      <Explainability queryData={explainabilityData} />
                    </div>
                  </CardBody>
                </Card>
              </div>
            ) : (
              <Card className="h-full flex items-center justify-center text-center p-6 border-dashed">
                <div className="text-ink-subtle text-xs">
                  <Terminal size={24} className="mx-auto mb-2 text-ink-subtle opacity-70" />
                  Submit a query to inspect token alignments, vector cosine weights, and context generation prompts.
                </div>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function LoaderIcon() {
  return (
    <svg className="animate-spin h-3.5 w-3.5 text-primary-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}
