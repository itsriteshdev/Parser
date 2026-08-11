import React, { useState } from 'react';
import { Network, Terminal, Compass, BarChart2, ChevronDown, ChevronUp } from 'lucide-react';
import TokenViewer from './TokenViewer';
import { Card, CardHeader, CardBody } from './ui/Card';
import { Badge } from './ui/Badge';

export default function Explainability({ queryData }) {
  const [expandedDoc, setExpandedDoc] = useState(null);
  const [showPrompt, setShowPrompt] = useState(false);

  if (!queryData || !queryData.queryAnalysis) {
    return (
      <div className="text-center py-8 text-ink-muted text-xs">
        No explainability context. Submit a question to inspect details.
      </div>
    );
  }

  const { queryAnalysis, results, prompt, modelUsed } = queryData;

  return (
    <div className="space-y-4">
      {/* ── Query Tokenizer Breakdown ─────────────────────────────── */}
      <Card>
        <CardBody className="p-4 space-y-3">
          <h3 className="text-xs font-bold text-ink dark:text-gray-200 flex items-center gap-1.5 border-b border-gray-100 dark:border-gray-800 pb-2">
            <Network size={14} className="text-primary-500" />
            Query Tokenizer Breakdown
          </h3>
          
          <div className="space-y-3">
            <div>
              <span className="text-[10px] text-ink-muted block">Query Text</span>
              <p className="font-semibold text-xs text-ink dark:text-gray-300 mt-0.5">"{queryAnalysis.text}"</p>
            </div>

            <TokenViewer tokens={queryAnalysis.tokens} signature={queryAnalysis.signature} />

            {/* Parameters Table */}
            {queryAnalysis.parameters && (
              <div className="bg-gray-50 dark:bg-slate-900/50 p-3 rounded-xl border border-gray-100 dark:border-slate-800/80">
                <span className="text-[10px] font-bold text-primary-500 block mb-2">Extracted Parameters</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
                  <div>
                    <span className="text-ink-subtle block">IP Addresses</span>
                    <code className="font-mono text-ink dark:text-gray-300 block truncate" title={queryAnalysis.parameters.ips.join(', ')}>
                      {queryAnalysis.parameters.ips.join(', ') || 'none'}
                    </code>
                  </div>
                  <div>
                    <span className="text-ink-subtle block">Timestamps</span>
                    <code className="font-mono text-ink dark:text-gray-300 block truncate" title={queryAnalysis.parameters.timestamps.join(', ')}>
                      {queryAnalysis.parameters.timestamps.join(', ') || 'none'}
                    </code>
                  </div>
                  <div>
                    <span className="text-ink-subtle block">Hex IDs</span>
                    <code className="font-mono text-ink dark:text-gray-300 block truncate" title={queryAnalysis.parameters.ids.join(', ')}>
                      {queryAnalysis.parameters.ids.join(', ') || 'none'}
                    </code>
                  </div>
                  <div>
                    <span className="text-ink-subtle block">Metrics</span>
                    <code className="font-mono text-ink dark:text-gray-300 block truncate" title={queryAnalysis.parameters.numbers.join(', ')}>
                      {queryAnalysis.parameters.numbers.join(', ') || 'none'}
                    </code>
                  </div>
                </div>
              </div>
            )}
          </div>
        </CardBody>
      </Card>

      {/* ── Embedding Match Breakdown ────────────────────────────── */}
      <Card>
        <CardBody className="p-4 space-y-3">
          <h3 className="text-xs font-bold text-ink dark:text-gray-200 flex items-center gap-1.5 border-b border-gray-100 dark:border-gray-800 pb-2">
            <BarChart2 size={14} className="text-primary-500" />
            Hybrid Matching Breakdown
          </h3>

          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {results.map((doc, idx) => {
              const isExpanded = expandedDoc === doc.id;
              return (
                <div
                  key={doc.id}
                  className="border border-gray-150 dark:border-gray-800 rounded-xl overflow-hidden bg-gray-50/50 dark:bg-slate-900/20"
                >
                  {/* Accordion Header */}
                  <div
                    onClick={() => setExpandedDoc(isExpanded ? null : doc.id)}
                    className="p-3 flex justify-between items-center gap-3 cursor-pointer hover:bg-gray-100/50 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="px-1.5 py-0.5 bg-primary-500 text-white rounded text-[10px] font-bold shrink-0">
                        Rank {idx + 1}
                      </span>
                      <span className="font-mono text-[10px] text-primary-500 shrink-0">
                        [{doc.similarities.weighted.toFixed(3)}]
                      </span>
                      <span className="text-xs text-ink dark:text-gray-300 truncate flex-1" title={doc.rawText}>
                        {doc.rawText}
                      </span>
                    </div>
                    {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </div>

                  {/* Accordion Body */}
                  {isExpanded && (
                    <div className="p-3.5 border-t border-gray-100 dark:border-slate-800/80 bg-white dark:bg-slate-900/60 space-y-3">
                      {/* Component similarities bar */}
                      <div className="space-y-2">
                        <span className="text-[10px] text-ink-muted block font-semibold">Cosine Vector Similarities</span>
                        
                        {/* Semantic similarity */}
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px]">
                            <span className="text-ink-subtle">Semantic Score</span>
                            <span className="font-mono text-ink dark:text-gray-300 font-bold">{doc.similarities.semantic.toFixed(3)}</span>
                          </div>
                          <div className="h-1 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                            <div className="h-full bg-cyan-500 rounded-full" style={{ width: `${Math.max(0, doc.similarities.semantic * 100)}%` }} />
                          </div>
                        </div>

                        {/* Structure similarity */}
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px]">
                            <span className="text-ink-subtle">Structure Score</span>
                            <span className="font-mono text-ink dark:text-gray-300 font-bold">{doc.similarities.structure.toFixed(3)}</span>
                          </div>
                          <div className="h-1 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                            <div className="h-full bg-purple-500 rounded-full" style={{ width: `${Math.max(0, doc.similarities.structure * 100)}%` }} />
                          </div>
                        </div>

                        {/* Parameter similarity */}
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px]">
                            <span className="text-ink-subtle">Parameter Score</span>
                            <span className="font-mono text-ink dark:text-gray-300 font-bold">{doc.similarities.parameter.toFixed(3)}</span>
                          </div>
                          <div className="h-1 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                            <div className="h-full bg-pink-500 rounded-full" style={{ width: `${Math.max(0, doc.similarities.parameter * 100)}%` }} />
                          </div>
                        </div>
                      </div>

                      {/* Metadata details */}
                      <div className="text-[10px] space-y-1 p-2.5 bg-gray-50 dark:bg-slate-900 rounded-lg border border-gray-100 dark:border-slate-800/80">
                        <div><span className="text-ink-subtle">Source file:</span> <b className="text-ink dark:text-gray-300 font-mono">{doc.sourceFile}</b></div>
                        <div className="break-all"><span className="text-ink-subtle">Signature:</span> <code className="text-purple-600 dark:text-purple-400 font-mono">{doc.signature}</code></div>
                        <div className="break-all"><span className="text-ink-subtle">Parameters:</span> <code className="text-cyan-600 dark:text-cyan-400 font-mono">{doc.parameters?.formattedString}</code></div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CardBody>
      </Card>

      {/* ── Context QA Prompt Template ────────────────────────────── */}
      <Card>
        <CardBody className="p-4">
          <button 
            onClick={() => setShowPrompt(!showPrompt)}
            className="flex items-center justify-between w-full text-xs font-bold text-ink dark:text-gray-200 border-b border-gray-100 dark:border-gray-800 pb-2 text-left"
          >
            <span className="flex items-center gap-1.5">
              <Terminal size={14} className="text-primary-500" />
              RAG Prompt Template ({modelUsed})
            </span>
            {showPrompt ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          {showPrompt && (
            <div className="mt-3 animate-fade-in">
              <pre className="font-mono text-[10px] text-ink-muted bg-slate-900 border border-slate-800 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap leading-relaxed">
                {prompt}
              </pre>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
