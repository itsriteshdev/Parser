import React from 'react';
import { Database, Percent, FileText, BarChart2 } from 'lucide-react';

export default function Dashboard({ stats, onClearDB }) {
  const totalTokens = (stats?.tokenDistribution?.WORD || 0) + 
                      (stats?.tokenDistribution?.NUMBER || 0) + 
                      (stats?.tokenDistribution?.SYMBOL || 0);

  const getPercentage = (count) => {
    if (totalTokens === 0) return 0;
    return ((count / totalTokens) * 100).toFixed(1);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
        <div className="glass-panel" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(147, 51, 234, 0.1)', color: '#a855f7' }}>
            <Database size={24} />
          </div>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Documents</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.totalDocuments || 0}</div>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(6, 182, 212, 0.1)', color: '#06b6d4' }}>
            <BarChart2 size={24} />
          </div>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Dimensions</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.embeddingDimensions?.hybrid || 1152}</div>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(236, 72, 153, 0.1)', color: '#ec4899' }}>
            <FileText size={24} />
          </div>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>Files Indexed</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.filesIndexed?.length || 0}</div>
          </div>
        </div>
      </div>

      {/* Distribution Chart and Files List */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
        {/* Token Distribution Custom CSS Graph */}
        <div className="glass-panel" style={{ padding: '20px' }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Percent size={18} color="var(--accent-purple)" />
            Token Classification Ratio
          </h3>
          
          {totalTokens === 0 ? (
            <div style={{ color: 'var(--color-text-muted)', textAlign: 'center', padding: '20px 0' }}>
              No documents indexed yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* WORD */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '4px' }}>
                  <span style={{ color: 'var(--tag-word-text)', fontWeight: 500 }}>WORD (Alphabetical)</span>
                  <span>{stats.tokenDistribution.WORD} ({getPercentage(stats.tokenDistribution.WORD)}%)</span>
                </div>
                <div style={{ height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ 
                    height: '100%', 
                    background: 'var(--tag-word-text)', 
                    width: `${getPercentage(stats.tokenDistribution.WORD)}%`,
                    transition: 'width 1s ease-out'
                  }} />
                </div>
              </div>

              {/* NUMBER */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '4px' }}>
                  <span style={{ color: 'var(--tag-number-text)', fontWeight: 500 }}>NUMBER (Digits/Hex)</span>
                  <span>{stats.tokenDistribution.NUMBER} ({getPercentage(stats.tokenDistribution.NUMBER)}%)</span>
                </div>
                <div style={{ height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ 
                    height: '100%', 
                    background: 'var(--tag-number-text)', 
                    width: `${getPercentage(stats.tokenDistribution.NUMBER)}%`,
                    transition: 'width 1s ease-out'
                  }} />
                </div>
              </div>

              {/* SYMBOL */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '4px' }}>
                  <span style={{ color: 'var(--tag-symbol-text)', fontWeight: 500 }}>SYMBOL (Special/Punctuation)</span>
                  <span>{stats.tokenDistribution.SYMBOL} ({getPercentage(stats.tokenDistribution.SYMBOL)}%)</span>
                </div>
                <div style={{ height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ 
                    height: '100%', 
                    background: 'var(--tag-symbol-text)', 
                    width: `${getPercentage(stats.tokenDistribution.SYMBOL)}%`,
                    transition: 'width 1s ease-out'
                  }} />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Database Control Center / Loaded Files */}
        <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '12px' }}>Index Manager</h3>
            {stats?.filesIndexed?.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '120px', overflowY: 'auto' }}>
                {stats.filesIndexed.map((file, idx) => (
                  <div key={idx} style={{ 
                    fontSize: '0.85rem', 
                    padding: '8px 12px', 
                    borderRadius: '6px', 
                    background: 'rgba(255,255,255,0.02)',
                    border: '1px solid rgba(255,255,255,0.05)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}>
                    📄 {file}
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>
                No active datasets loaded in index.
              </p>
            )}
          </div>

          {stats?.totalDocuments > 0 && (
            <button 
              className="btn-secondary" 
              onClick={onClearDB}
              style={{ borderColor: 'rgba(239, 68, 68, 0.2)', color: '#f87171', justifyContent: 'center', marginTop: '16px' }}
            >
              Reset Vector Database
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
