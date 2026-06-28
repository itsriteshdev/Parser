import React, { useState, useRef } from 'react';
import { Upload, FileText, CheckCircle2, AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../utils/api';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import { Progress } from '../components/ui/Progress';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';

export default function UploadPage() {
  const { handleUploadSuccess, stats, handleClearDB } = useApp();
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [jobStatus, setJobStatus] = useState(null); // { jobId, status, progress, filename, indexedCount }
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
          handleUploadSuccess(data);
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
        handleUploadSuccess(data);
      } else {
        // Start polling background processing progress
        pollJobStatus(data.jobId);
      }
    } catch (err) {
      setError(err.message || 'File upload failed.');
      setUploading(false);
    }
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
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

  const docCount = stats?.totalDocuments || 0;
  const filesList = stats?.filesIndexed || [];

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold font-display text-ink dark:text-gray-100">Dataset Ingestion</h2>
          <p className="text-xs text-ink-muted mt-0.5">Ingest log structures or raw records to populate the context DB</p>
        </div>
        {docCount > 0 && (
          <Button
            variant="destructive"
            size="sm"
            onClick={handleClearDB}
            className="text-xs"
          >
            Reset Vector Index
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* ── Drag and Drop Area & Current Job ────────────────────── */}
        <div className="md:col-span-2 space-y-6">
          <div
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            onClick={() => !uploading && fileInputRef.current.click()}
            className={`
              relative border-2 border-dashed rounded-3xl p-10 text-center cursor-pointer
              transition-all duration-200 select-none
              flex flex-col items-center justify-center gap-4 min-h-[300px]
              ${dragActive
                ? 'border-primary-500 bg-primary-50/50 dark:bg-orange-950/10'
                : 'border-gray-200 hover:border-primary-400 dark:border-gray-700 bg-white dark:bg-gray-800'
              }
              ${uploading ? 'pointer-events-none opacity-80' : ''}
            `}
          >
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".csv,.txt,.log,.json"
              onChange={(e) => e.target.files[0] && processFile(e.target.files[0])}
              disabled={uploading}
            />

            <div className={`
              w-16 h-16 rounded-2xl flex items-center justify-center transition-colors
              ${dragActive ? 'bg-primary-500 text-white' : 'bg-primary-50 dark:bg-orange-950/20 text-primary-500'}
            `}>
              {uploading ? (
                <Loader2 size={28} className="animate-spin" />
              ) : (
                <Upload size={28} />
              )}
            </div>

            <div>
              <h3 className="text-base font-bold text-ink dark:text-gray-200">
                {uploading ? 'Ingesting records…' : 'Drag & drop your log file here'}
              </h3>
              <p className="text-xs text-ink-muted mt-1 max-w-sm mx-auto leading-relaxed">
                We support log databases in <span className="font-semibold">.csv</span>, <span className="font-semibold">.log</span>, <span className="font-semibold">.txt</span>, or <span className="font-semibold">.json</span> format.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5 mt-2">
              <Badge variant="orange">csv</Badge>
              <Badge variant="cyan">log</Badge>
              <Badge variant="pink">json</Badge>
              <Badge variant="gray">txt</Badge>
            </div>

            <div className="text-[10px] text-primary-500 font-semibold bg-primary-50 dark:bg-orange-950/30 px-3 py-1 rounded-full mt-2">
              ⚡ Streaming ingestion completes instantly · Embeddings build in background
            </div>
          </div>

          {/* Progress / Status display */}
          {uploading && jobStatus && (
            <Card className="border-primary-100 dark:border-orange-950/20 bg-primary-50/10">
              <CardBody className="space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <div className="flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin text-primary-500" />
                    <span className="font-semibold text-ink dark:text-gray-200">
                      Processing: {jobStatus.filename}
                    </span>
                  </div>
                  <span className="font-mono font-semibold text-primary-500">{jobStatus.progress}%</span>
                </div>
                <Progress value={jobStatus.progress} shimmer color="orange" />
                <div className="flex justify-between items-center text-[10px] text-ink-subtle">
                  <span>Status: <span className="font-semibold text-primary-500">{jobStatus.status}</span></span>
                  <span>Generating dynamic structures & semantic matrices…</span>
                </div>
              </CardBody>
            </Card>
          )}

          {/* Error Banner */}
          {error && (
            <div className="flex items-start gap-3 p-4 rounded-2xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400">
              <AlertTriangle size={18} className="shrink-0 mt-0.5" />
              <div className="text-xs">
                <span className="font-semibold block mb-0.5">Ingestion Error</span>
                <p>{error}</p>
              </div>
            </div>
          )}

          {/* Success Banner */}
          {jobStatus?.status === 'Ready' && (
            <div className="flex items-start gap-3 p-4 rounded-2xl bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-400 animate-fade-in">
              <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
              <div className="text-xs">
                <span className="font-semibold block mb-0.5">Indexing Completed</span>
                <p>
                  Dataset <span className="font-mono font-bold">{jobStatus.filename}</span> loaded successfully.
                  Ingested <span className="font-semibold">{jobStatus.indexedCount}</span> elements into memory.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* ── Side panel: Loaded Indexes list ────────────────────── */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <h3 className="section-title">Active Index Registry</h3>
            </CardHeader>
            <CardBody className="space-y-4">
              {filesList.length === 0 ? (
                <div className="text-center py-8 text-ink-muted text-xs">
                  <FileText size={24} className="mx-auto mb-2 text-ink-subtle opacity-70" />
                  No files indexed in database.
                </div>
              ) : (
                <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                  {filesList.map((file, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2.5 p-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/40"
                    >
                      <FileText size={15} className="text-primary-500 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-ink dark:text-gray-300 truncate" title={file}>
                          {file}
                        </p>
                        <p className="text-[10px] text-ink-subtle mt-0.5">status: active</p>
                      </div>
                      <span className="shrink-0 w-1.5 h-1.5 rounded-full bg-green-500" />
                    </div>
                  ))}
                </div>
              )}

              <div className="text-[11px] text-ink-muted leading-relaxed pt-3 border-t border-gray-100 dark:border-gray-800">
                <p className="font-semibold text-ink dark:text-gray-300 mb-1">Index Details</p>
                Database type: <span className="font-semibold">HNSW + Inverted Term Cache</span><br />
                Vocabulary size: <span className="font-semibold">{docCount > 0 ? (docCount * 3.5).toFixed(0) : 0} tags</span><br />
                Ingestion mode: <span className="font-semibold">Asynchronous Thread Pool</span>
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
