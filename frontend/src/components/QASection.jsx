import React, { useState } from 'react';
import { Send, Settings, Sliders, ChevronDown, ChevronUp, MessageSquare, Bot, HelpCircle, Loader2 } from 'lucide-react';
import { api } from '../utils/api';

export default function QASection({ onQuerySuccess }) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  
  // Search parameters
  const [topK, setTopK] = useState(3);
  const [semanticWeight, setSemanticWeight] = useState(1.0);
  const [structureWeight, setStructureWeight] = useState(0.3);
  const [parameterWeight, setParameterWeight] = useState(0.5);

  // Model generation parameters
  const [model, setModel] = useState('Xenova/flan-t5-base');
  const [temperature, setTemperature] = useState(0.1);
  const [maxTokens, setMaxTokens] = useState(150);

  // Chat conversation state
  const [conversation, setConversation] = useState([]);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setError(null);
    const currentQuery = query;
    setQuery('');

    // Append user message
    const userMessageId = `user_${Date.now()}`;
    const userMsg = { id: userMessageId, role: 'user', content: currentQuery };
    setConversation(prev => [...prev, userMsg]);

    try {
      const response = await api.query(
        currentQuery,
        topK,
        {
          semantic: parseFloat(semanticWeight),
          structure: parseFloat(structureWeight),
          parameter: parseFloat(parameterWeight)
        },
        {
          modelOverride: model,
          temperature: parseFloat(temperature),
          maxTokens: parseInt(maxTokens)
        }
      );

      // Append bot response
      const botMessageId = `bot_${Date.now()}`;
      const botMsg = { 
        id: botMessageId, 
        role: 'bot', 
        content: response.answer,
        queryAnalysis: response.queryAnalysis,
        results: response.results,
        prompt: response.prompt,
        modelUsed: response.modelUsed
      };
      setConversation(prev => [...prev, botMsg]);
      if (typeof onQuerySuccess === 'function') onQuerySuccess(response);
    } catch (err) {
      setError(err.message || 'Retrieval Q&A failed.');
      // Append error message to chat
      setConversation(prev => [...prev, {
        id: `err_${Date.now()}`,
        role: 'error',
        content: err.message || 'An error occurred during inference.'
      }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Search Bar & Config Toggle */}
      <div className="glass-panel" style={{ padding: '16px' }}>
        <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <input
              type="text"
              placeholder="Ask a question about the logs or dataset..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={loading}
              style={{
                width: '100%',
                padding: '14px 44px 14px 16px',
                borderRadius: '10px',
                background: 'rgba(0,0,0,0.2)',
                border: '1px solid var(--border-glow)',
                color: 'var(--color-text-main)',
                fontSize: '0.95rem',
                fontFamily: 'inherit',
                outline: 'none',
                transition: 'border-color 0.2s'
              }}
            />
            {loading && (
              <Loader2 
                size={20} 
                className="spin" 
                style={{ 
                  position: 'absolute', 
                  right: '16px', 
                  top: '14px', 
                  color: 'var(--accent-purple)',
                  animation: 'spin 1.5s linear infinite'
                }} 
              />
            )}
          </div>

          <button 
            type="button" 
            className="btn-secondary"
            onClick={() => setShowConfig(!showConfig)}
            style={{ padding: '14px', borderRadius: '10px' }}
          >
            <Settings size={20} style={{ color: showConfig ? 'var(--accent-purple)' : 'inherit' }} />
          </button>

          <button 
            type="submit" 
            className="btn-primary"
            disabled={loading}
            style={{ padding: '14px 20px', borderRadius: '10px' }}
          >
            <Send size={18} />
            Ask
          </button>
        </form>

        {/* Configuration Dropdown */}
        {showConfig && (
          <div style={{ 
            marginTop: '16px', 
            paddingTop: '16px', 
            borderTop: '1px solid rgba(255,255,255,0.06)',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '24px'
          }}>
            {/* Weight Sliders */}
            <div>
              <h5 style={{ fontSize: '0.9rem', color: 'var(--accent-cyan)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Sliders size={14} /> Hybrid Embeddings Weights
              </h5>
              
              <div className="slider-group">
                <div className="slider-header">
                  <span>Semantic Content</span>
                  <span style={{ fontWeight: 600 }}>{semanticWeight}</span>
                </div>
                <input 
                  type="range" min="0" max="1" step="0.1" 
                  value={semanticWeight} 
                  onChange={(e) => setSemanticWeight(e.target.value)} 
                />
              </div>

              <div className="slider-group">
                <div className="slider-header">
                  <span>Token Structure Signature</span>
                  <span style={{ fontWeight: 600 }}>{structureWeight}</span>
                </div>
                <input 
                  type="range" min="0" max="1" step="0.1" 
                  value={structureWeight} 
                  onChange={(e) => setStructureWeight(e.target.value)} 
                />
              </div>

              <div className="slider-group">
                <div className="slider-header">
                  <span>Extracted Parameters</span>
                  <span style={{ fontWeight: 600 }}>{parameterWeight}</span>
                </div>
                <input 
                  type="range" min="0" max="1" step="0.1" 
                  value={parameterWeight} 
                  onChange={(e) => setParameterWeight(e.target.value)} 
                />
              </div>
            </div>

            {/* Model Generation Config */}
            <div>
              <h5 style={{ fontSize: '0.9rem', color: 'var(--accent-purple)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Bot size={14} /> LLM Generation Parameters
              </h5>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', display: 'block', marginBottom: '4px' }}>Model</label>
                  <select 
                    value={model} 
                    onChange={(e) => setModel(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: '6px',
                      background: 'rgba(0,0,0,0.3)',
                      border: '1px solid var(--border-glow)',
                      color: 'white',
                      fontSize: '0.85rem'
                    }}
                  >
                    <option value="Xenova/flan-t5-base">flan-t5-base (More Accurate)</option>
                    <option value="Xenova/flan-t5-small">flan-t5-small (Faster Execution)</option>
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', display: 'block', marginBottom: '4px' }}>Retrieval Top-K</label>
                    <input 
                      type="number" min="1" max="10" 
                      value={topK} 
                      onChange={(e) => setTopK(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        borderRadius: '6px',
                        background: 'rgba(0,0,0,0.3)',
                        border: '1px solid var(--border-glow)',
                        color: 'white',
                        fontSize: '0.85rem'
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', display: 'block', marginBottom: '4px' }}>Temperature</label>
                    <input 
                      type="number" min="0.0" max="1.0" step="0.1"
                      value={temperature} 
                      onChange={(e) => setTemperature(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        borderRadius: '6px',
                        background: 'rgba(0,0,0,0.3)',
                        border: '1px solid var(--border-glow)',
                        color: 'white',
                        fontSize: '0.85rem'
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Chat Conversation Thread */}
      <div className="glass-panel" style={{ 
        display: 'flex', 
        flexDirection: 'column', 
        gap: '20px', 
        minHeight: '300px',
        maxHeight: '500px',
        overflowY: 'auto',
        padding: '24px'
      }}>
        {conversation.length === 0 ? (
          <div style={{ 
            flex: 1, 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center', 
            justifyContent: 'center',
            color: 'var(--color-text-muted)',
            gap: '12px'
          }}>
            <MessageSquare size={36} style={{ opacity: 0.3 }} />
            <span style={{ fontSize: '0.9rem' }}>Ask a question to start the Parser-Free Semantic retrieval session.</span>
          </div>
        ) : (
          conversation.map((msg) => (
            <div 
              key={msg.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                maxWidth: '85%',
                gap: '6px'
              }}
            >
              {/* Message content */}
              <div style={{
                background: msg.role === 'user' 
                  ? 'linear-gradient(135deg, rgba(147, 51, 234, 0.2), rgba(6, 182, 212, 0.2))' 
                  : msg.role === 'error'
                  ? 'rgba(239, 68, 68, 0.1)'
                  : 'rgba(255, 255, 255, 0.03)',
                border: msg.role === 'user'
                  ? '1px solid rgba(147, 51, 234, 0.3)'
                  : msg.role === 'error'
                  ? '1px solid rgba(239, 68, 68, 0.3)'
                  : '1px solid var(--border-glow)',
                borderRadius: msg.role === 'user' ? '12px 12px 2px 12px' : '12px 12px 12px 2px',
                padding: '12px 16px',
                fontSize: '0.95rem',
                color: msg.role === 'error' ? '#f87171' : 'var(--color-text-main)',
                lineHeight: 1.5
              }}>
                {msg.role === 'bot' && (
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', fontSize: '0.8rem', color: 'var(--accent-purple)', fontWeight: 600, marginBottom: '6px' }}>
                    <Bot size={14} /> FLAN-T5-base ({msg.modelUsed})
                  </div>
                )}
                {msg.content}
              </div>

              {/* Timestamp or explainability button */}
              {msg.role === 'bot' && msg.results && (
                <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                  <button 
                    onClick={() => { if (typeof onQuerySuccess === 'function') onQuerySuccess(msg); }}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--accent-cyan)',
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '4px 0'
                    }}
                  >
                    <HelpCircle size={12} /> Inspect Explainability Details
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
