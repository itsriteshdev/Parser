import React, { useState, useRef } from 'react';
import { Upload, FileText, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { api } from '../utils/api';

export default function FileUpload({ onUploadSuccess }) {
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [jobStatus, setJobStatus] = useState(null); // { jobId, status, progress, filename }
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);

  const pollJobStatus = (jobId) => {
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`http://localhost:8000/api/upload/status/${jobId}`);
        if (!res.ok) return;
        const data = await res.json();
        setJobStatus(data);

        if (data.status === 'Ready') {
          clearInterval(interval);
          setUploading(false);
          onUploadSuccess(data);
        } else if (data.status === 'Failed') {
          clearInterval(interval);
          setUploading(false);
          setError(data.error || 'Background embedding generation failed.');
        }
      } catch (err) {
        console.error('Polling error:', err);
      }
    }, 1000);
  };

  const processFile = async (file) => {
    if (!file) return;
    const name = file.name;
    if (!name.endsWith('.csv') && !name.endsWith('.txt') && !name.endsWith('.log') && !name.endsWith('.json')) {
      setError('Unsupported file type. Please upload a CSV, TXT, LOG, or JSON file.');
      return;
    }

    setUploading(true);
    setError(null);
    setJobStatus(null);

    try {
      const data = await api.uploadFile(file);
      setJobStatus(data);

      if (data.status === 'Ready') {
        setUploading(false);
        onUploadSuccess(data);
      } else {
        // Start polling background processing progress
        pollJobStatus(data.jobId);
      }
    } catch (err) {
      setError(err.message || 'File upload failed.');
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div 
        className="glass-panel"
        onDragEnter={() => setDragActive(true)}
        onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current.click()}
        style={{
          border: dragActive ? '2px dashed var(--accent-purple)' : '1px dashed var(--border-glow)',
          background: dragActive ? 'rgba(147, 51, 234, 0.05)' : 'var(--bg-card)',
          padding: '36px 20px',
          textAlign: 'center',
          cursor: 'pointer',
          borderRadius: '16px',
        }}
      >
        <input 
          ref={fileInputRef}
          type="file" 
          style={{ display: 'none' }} 
          accept=".csv,.txt,.log,.json"
          onChange={(e) => e.target.files[0] && processFile(e.target.files[0])}
          disabled={uploading}
        />

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
          {uploading ? (
            <Loader2 size={44} style={{ color: 'var(--accent-purple)', animation: 'spin 1.5s linear infinite' }} />
          ) : (
            <Upload size={44} style={{ color: 'var(--accent-cyan)' }} />
          )}

          <div>
            <h3 style={{ fontSize: '1.2rem', marginBottom: '8px' }}>
              {uploading ? `Processing Dataset: ${jobStatus?.status || 'Uploaded'} (${jobStatus?.progress || 0}%)` : 'Upload Log Dataset or CSV'}
            </h3>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>
              Drag and drop your <b>.csv</b>, <b>.log</b>, <b>.txt</b>, or <b>.json</b> file here.
            </p>
            <p style={{ color: 'var(--accent-cyan)', fontSize: '0.8rem', marginTop: '8px' }}>
              ⚡ <b>Instant Upload:</b> Streaming ingestion completes immediately. Embeddings generate asynchronously in the background.
            </p>
          </div>
        </div>
      </div>

      {/* Progress Bar Component */}
      {uploading && jobStatus && (
        <div className="glass-panel" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
            <span>Status: <b>{jobStatus.status}</b></span>
            <span>{jobStatus.progress}%</span>
          </div>
          <div style={{ height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', overflow: 'hidden' }}>
            <div style={{ height: '100%', background: 'var(--accent-purple)', width: `${jobStatus.progress}%`, transition: 'width 0.3s ease' }} />
          </div>
        </div>
      )}

      {error && (
        <div className="glass-panel" style={{ borderColor: 'rgba(239, 68, 68, 0.2)', background: 'rgba(239, 68, 68, 0.05)', color: '#f87171', display: 'flex', gap: '12px', alignItems: 'center' }}>
          <AlertCircle size={20} /> <span>{error}</span>
        </div>
      )}

      {jobStatus?.status === 'Ready' && (
        <div className="glass-panel" style={{ borderColor: 'rgba(52, 211, 153, 0.2)', background: 'rgba(52, 211, 153, 0.05)', color: '#34d399', display: 'flex', gap: '12px', alignItems: 'center' }}>
          <CheckCircle size={20} /> <span>Dataset <b>{jobStatus.filename}</b> fully indexed ({jobStatus.indexedCount} records ready).</span>
        </div>
      )}

      <style>{`@keyframes spin { 100% { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
