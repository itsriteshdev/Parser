import React, { useState } from 'react';
import { Network, Terminal, Compass, BarChart, ChevronDown, ChevronUp } from 'lucide-react';
import TokenViewer from './TokenViewer';

export default function Explainability({ queryData }) {
  const [expandedDoc, setExpandedDoc] = useState(null);
  const [showPrompt, setShowPrompt] = useState(false);

  if (!queryData) {
    return (
      <div className="glass-panel" style={{ color: 'var(--color-text-muted)', textAlign: 'center', padding: '40px 20px' }}>
        No explainability context. Submit a question to inspect token embeddings, similarity weights, and model prompts.
      </div>
    );
  }

  const { queryAnalysis, results, prompt, modelUsed } = queryData;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      
      {/* Query Parsing Analysis */}
      <div className="glass-panel">
        <h3 style={{ fontSize: '1.1rem', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--accent-cyan)' }}>
          <Network size={20} />
          Query Tokenizer Breakdown
        </h3>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginBottom: '8px' }}>Query Text</div>
            <div style={{ fontWeight: 600, fontSize: '1rem', color: 'var(--color-text-main)' }}>"{queryAnalysis.text}"</div>
          </div>

          <TokenViewer tokens={queryAnalysis.tokens} signature={queryAnalysis.signature} />

          {/* Parameters Table */}
          {queryAnalysis.parameters && (
            <div style={{ background: 'rgba(0,0,0,0.1)', padding: '12px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.04)' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginBottom: '8px' }}>Extracted Query Parameters</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px' }}>
                <div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>IPs</span>
                  <div style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>{queryAnalysis.parameters.ips.join(', ') || 'none'}</div>
                </div>
                <div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Timestamps</span>
                  <div style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>{queryAnalysis.parameters.timestamps.join(', ') || 'none'}</div>
                </div>
                <div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>IDs</span>
                  <div style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>{queryAnalysis.parameters.ids.join(', ') || 'none'}</div>
                </div>
                <div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Metrics</span>
                  <div style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>{queryAnalysis.parameters.numbers.join(', ') || 'none'}</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Embedding Match Breakdown */}
      <div className="glass-panel">
        <h3 style={{ fontSize: '1.1rem', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--accent-purple)' }}>
          <BarChart size={20} />
          Hybrid Embedding Matches & Component Similarities
        </h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {results.map((doc, idx) => {
            const isExpanded = expandedDoc === doc.id;
            return (
              <div 
                key={doc.id}
                style={{
                  border: '1px solid rgba(255,255,255,0.06)',
                  borderRadius: '10px',
                  background: 'rgba(0,0,0,0.15)',
                  overflow: 'hidden'
                }}
              >
                {/* Accordion Header */}
                <div 
                  onClick={() => setExpandedDoc(isExpanded ? null : doc.id)}
                  style={{
                    padding: '12px 16px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    cursor: 'pointer',
                    background: 'rgba(255,255,255,0.02)'
                  }}
                >
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flex: 1, minWidth: 0 }}>
                    <span style={{ 
                      background: 'var(--accent-purple)', 
                      color: 'white', 
                      fontSize: '0.75rem', 
                      padding: '2px 6px', 
                      borderRadius: '4px',
                      fontWeight: 600
                    }}>
                      Rank {idx + 1}
                    </span>
                    <span style={{ 
                      fontSize: '0.85rem', 
                      color: 'var(--color-text-muted)',
                      fontFamily: 'monospace'
                    }}>
                      [Score: {doc.similarities.weighted.toFixed(3)}]
                    </span>
                    <span style={{ 
                      color: 'var(--color-text-main)', 
                      fontSize: '0.9rem',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      flex: 1
                    }}>
                      {doc.rawText}
                    </span>
                  </div>
                  {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </div>

                {/* Accordion Body */}
                {isExpanded && (
                  <div style={{ padding: '16px', borderTop: '1px solid rgba(255,255,255,0.05)', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    {/* Component similarities bar */}
                    <div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginBottom: '8px' }}>Component Cosine Similarities</div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {/* Semantic similarity */}
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '2px' }}>
                            <span>Semantic Text Similarity</span>
                            <span>{doc.similarities.semantic.toFixed(3)}</span>
                          </div>
                          <div style={{ height: '4px', background: 'rgba(255,255,255,0.05)', borderRadius: '2px', overflow: 'hidden' }}>
                            <div style={{ height: '100%', background: 'var(--accent-cyan)', width: `${Math.max(0, doc.similarities.semantic * 100)}%` }} />
                          </div>
                        </div>

                        {/* Structure similarity */}
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '2px' }}>
                            <span>Structure Signature Similarity</span>
                            <span>{doc.similarities.structure.toFixed(3)}</span>
                          </div>
                          <div style={{ height: '4px', background: 'rgba(255,255,255,0.05)', borderRadius: '2px', overflow: 'hidden' }}>
                            <div style={{ height: '100%', background: 'var(--accent-purple)', width: `${Math.max(0, doc.similarities.structure * 100)}%` }} />
                          </div>
                        </div>

                        {/* Parameter similarity */}
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '2px' }}>
                            <span>Dynamic Parameters Similarity</span>
                            <span>{doc.similarities.parameter.toFixed(3)}</span>
                          </div>
                          <div style={{ height: '4px', background: 'rgba(255,255,255,0.05)', borderRadius: '2px', overflow: 'hidden' }}>
                            <div style={{ height: '100%', background: 'var(--accent-pink)', width: `${Math.max(0, doc.similarities.parameter * 100)}%` }} />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Metadata details */}
                    <div style={{ fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: '6px', padding: '10px', background: 'rgba(0,0,0,0.1)', borderRadius: '6px' }}>
                      <div><b>Source File:</b> {doc.sourceFile}</div>
                      <div><b>Structure Signature:</b> <code style={{ color: 'var(--accent-purple)' }}>{doc.signature}</code></div>
                      <div><b>Parameters parsed:</b> <code style={{ color: 'var(--accent-cyan)' }}>{doc.parameters.formattedString}</code></div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Prompts sent to QA Generation model */}
      <div className="glass-panel">
        <button 
          onClick={() => setShowPrompt(!showPrompt)}
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--color-text-main)',
            fontSize: '1.1rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            fontFamily: 'Outfit, sans-serif',
            fontWeight: 600
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Terminal size={20} style={{ color: 'var(--accent-pink)' }} />
            Context QA Prompt Template ({modelUsed})
          </span>
          {showPrompt ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        {showPrompt && (
          <div style={{ marginTop: '16px' }}>
            <pre style={{
              fontFamily: 'Fira Code, monospace',
              fontSize: '0.8rem',
              color: 'var(--color-text-muted)',
              background: 'rgba(0,0,0,0.25)',
              padding: '16px',
              borderRadius: '10px',
              border: '1px solid rgba(255,255,255,0.05)',
              overflowX: 'auto',
              whiteSpace: 'pre-wrap',
              lineHeight: '1.5'
            }}>
              {prompt}
            </pre>
          </div>
        )}
      </div>

    </div>
  );
}
