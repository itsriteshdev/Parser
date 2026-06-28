import React, { useState } from 'react';
import { Eye, Info } from 'lucide-react';

export default function TokenViewer({ tokens, signature }) {
  const [selectedToken, setSelectedToken] = useState(null);

  if (!tokens || tokens.length === 0) {
    return (
      <div className="glass-panel" style={{ color: 'var(--color-text-muted)', textAlign: 'center', padding: '20px' }}>
        No token data available. Perform a query or select a document to inspect.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Signature Panel */}
      {signature && (
        <div className="glass-panel" style={{ padding: '16px', background: 'rgba(147, 51, 234, 0.02)' }}>
          <h4 style={{ fontSize: '0.9rem', color: 'var(--accent-purple)', textTransform: 'uppercase', marginBottom: '8px', letterSpacing: '0.05em' }}>
            Structure Signature
          </h4>
          <div style={{ 
            fontFamily: 'Fira Code, monospace', 
            fontSize: '0.85rem', 
            background: 'rgba(0,0,0,0.2)', 
            padding: '10px 14px', 
            borderRadius: '8px', 
            border: '1px solid rgba(255,255,255,0.05)',
            maxHeight: '100px',
            overflowY: 'auto',
            lineHeight: '1.6'
          }}>
            {signature}
          </div>
        </div>
      )}

      {/* Grid of Tokens */}
      <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <h4 style={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Eye size={18} color="var(--accent-cyan)" />
          Parser-Free Token Grid
        </h4>
        <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: '-8px' }}>
          Click on any token tag to inspect classifier parameters and offsets.
        </p>

        <div style={{ 
          display: 'flex', 
          flexWrap: 'wrap', 
          gap: '4px', 
          background: 'rgba(0,0,0,0.15)', 
          padding: '16px', 
          borderRadius: '10px',
          maxHeight: '240px',
          overflowY: 'auto'
        }}>
          {tokens.map((token, idx) => (
            <span
              key={idx}
              className={`token-tag ${token.type}`}
              onClick={() => setSelectedToken(token)}
              style={{
                cursor: 'pointer',
                transform: selectedToken?.index === token.index ? 'scale(1.1)' : 'scale(1)',
                boxShadow: selectedToken?.index === token.index ? '0 0 10px rgba(255,255,255,0.15)' : 'none',
                transition: 'transform 0.15s ease'
              }}
            >
              {token.token}
            </span>
          ))}
        </div>
      </div>

      {/* Token Details Panel */}
      {selectedToken && (
        <div className="glass-panel" style={{ 
          display: 'flex', 
          alignItems: 'flex-start', 
          gap: '16px', 
          borderColor: 'rgba(255, 255, 255, 0.15)',
          background: 'rgba(255,255,255,0.02)'
        }}>
          <div style={{ padding: '8px', borderRadius: '50%', background: 'rgba(255, 255, 255, 0.05)', color: 'var(--color-text-muted)' }}>
            <Info size={20} />
          </div>
          <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '12px' }}>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Token Index</div>
              <div style={{ fontFamily: 'Fira Code, monospace', fontWeight: 600 }}>{selectedToken.index}</div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Raw Token</div>
              <div style={{ fontFamily: 'Fira Code, monospace', fontWeight: 600 }}>"{selectedToken.token}"</div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Cleaned Token</div>
              <div style={{ fontFamily: 'Fira Code, monospace', fontWeight: 600 }}>"{selectedToken.cleanToken}"</div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Classifier Type</div>
              <span className={`token-tag ${selectedToken.type}`} style={{ margin: 0 }}>
                {selectedToken.type}
              </span>
            </div>
          </div>
          <button 
            onClick={() => setSelectedToken(null)}
            style={{ 
              background: 'transparent', 
              border: 'none', 
              color: 'var(--color-text-muted)', 
              cursor: 'pointer',
              fontSize: '1.2rem',
              lineHeight: 1
            }}
          >
            &times;
          </button>
        </div>
      )}
    </div>
  );
}
