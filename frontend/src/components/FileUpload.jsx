import React, { useState, useRef } from 'react';
import { Upload, FileText, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { api } from '../utils/api';

export default function FileUpload({ onUploadSuccess }) {
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const processFile = async (file) => {
    if (!file) return;
    
    const name = file.name;
    if (!name.endsWith('.csv') && !name.endsWith('.txt')) {
      setError('Unsupported file type. Please upload a CSV or TXT file.');
      return;
    }

    setUploading(true);
    setError(null);
    setResult(null);

    try {
      const data = await api.uploadFile(file);
      setResult(data);
      onUploadSuccess(data);
    } catch (err) {
      setError(err.message || 'File upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const onButtonClick = () => {
    fileInputRef.current.click();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div 
        className="glass-panel"
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        style={{
          border: dragActive ? '2px dashed var(--accent-purple)' : '1px dashed var(--border-glow)',
          background: dragActive ? 'rgba(147, 51, 234, 0.05)' : 'var(--bg-card)',
          padding: '40px 20px',
          textAlign: 'center',
          cursor: 'pointer',
          borderRadius: '16px',
          position: 'relative'
        }}
        onClick={onButtonClick}
      >
        <input 
          ref={fileInputRef}
          type="file" 
          style={{ display: 'none' }} 
          accept=".csv,.txt"
          onChange={handleChange}
          disabled={uploading}
        />

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
          {uploading ? (
            <Loader2 size={48} className="spin" style={{ color: 'var(--accent-purple)', animation: 'spin 1.5s linear infinite' }} />
          ) : (
            <Upload size={48} style={{ color: 'var(--accent-cyan)' }} />
          )}

          <div>
            <h3 style={{ fontSize: '1.2rem', marginBottom: '8px' }}>
              {uploading ? 'Tokenizing & Indexing Dataset...' : 'Upload your Dataset or Logs'}
            </h3>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>
              Drag and drop your <b>.csv</b> or <b>.txt</b> file here, or click to browse.
            </p>
            <p style={{ color: 'var(--accent-purple)', fontSize: '0.75rem', marginTop: '6px' }}>
              *Note: Large datasets are chunked efficiently. Max indexing cap is 200 records for server safety.
            </p>
          </div>
        </div>
      </div>

      {/* CSS Animation Keyframes injected */}
      <style>{`
        @keyframes spin {
          100% { transform: rotate(360deg); }
        }
      `}</style>

      {/* Error Message */}
      {error && (
        <div className="glass-panel" style={{ 
          borderColor: 'rgba(239, 68, 68, 0.2)', 
          background: 'rgba(239, 68, 68, 0.05)',
          display: 'flex', 
          alignItems: 'center', 
          gap: '12px',
          color: '#f87171' 
        }}>
          <AlertCircle size={20} />
          <span style={{ fontSize: '0.9rem' }}>{error}</span>
        </div>
      )}

      {/* Success Notification */}
      {result && (
        <div className="glass-panel" style={{ 
          borderColor: 'rgba(52, 211, 153, 0.2)', 
          background: 'rgba(52, 211, 153, 0.05)',
          display: 'flex', 
          alignItems: 'center', 
          gap: '12px',
          color: '#34d399'
        }}>
          <CheckCircle size={20} />
          <div style={{ fontSize: '0.9rem' }}>
            Successfully indexed <b>{result.indexedCount}</b> items from <b>{result.filename}</b>.
          </div>
        </div>
      )}

      {/* Dataset Preview Grid */}
      {result?.preview && (
        <div className="glass-panel" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <h4 style={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={16} /> Dataset Preview (Top Rows)
          </h4>
          <div style={{ overflowX: 'auto', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '8px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.04)', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                  {Object.keys(result.preview[0] || {}).map((key, i) => (
                    <th key={i} style={{ padding: '10px 14px', color: 'var(--color-text-muted)', fontWeight: 600 }}>{key}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.preview.map((row, rowIdx) => (
                  <tr key={rowIdx} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', background: rowIdx % 2 === 0 ? 'rgba(0,0,0,0.1)' : 'transparent' }}>
                    {Object.values(row).map((val, colIdx) => (
                      <td key={colIdx} style={{ padding: '10px 14px', whiteSpace: 'nowrap', maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {String(val)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
