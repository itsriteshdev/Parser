import React, { useState, useEffect } from 'react';
import { Play, Activity, CheckCircle, AlertTriangle, Cpu, RefreshCw, BarChart, Server } from 'lucide-react';
import { api } from '../utils/api';
import { Card, CardHeader, CardBody } from './ui/Card';
import { Badge } from './ui/Badge';

export default function AIAnomalyDetector() {
  const [status, setStatus] = useState({
    status: 'idle',
    progress: 0,
    current_epoch: 0,
    total_epochs: 15,
    train_loss: 0,
    message: '',
    has_checkpoint: false,
    fusion_mode: 'attention',
    loss_type: 'infonce',
    dataset_type: 'HDFS',
    evaluation_report: null
  });

  const [config, setConfig] = useState({
    epochs: 15,
    fusion_mode: 'attention',
    loss_type: 'infonce',
    dataset_type: 'HDFS'
  });

  const [loading, setLoading] = useState(false);
  const [predictions, setPredictions] = useState(null);
  const [scanLoading, setScanLoading] = useState(false);
  const [selectedSequence, setSelectedSequence] = useState(null);

  // Poll model status every 3 seconds if training
  useEffect(() => {
    fetchStatus();
    let interval;
    if (status.status === 'training') {
      interval = setInterval(fetchStatus, 3000);
    }
    return () => clearInterval(interval);
  }, [status.status]);

  const fetchStatus = async () => {
    try {
      const data = await api.getAIStatus();
      setStatus(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleTrain = async () => {
    setLoading(true);
    try {
      const res = await api.trainAI(config);
      setStatus(prev => ({
        ...prev,
        status: 'training',
        progress: 0,
        message: 'Starting training pipeline...'
      }));
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleScan = async () => {
    setScanLoading(true);
    try {
      const res = await api.predictAI(config.dataset_type);
      setPredictions(res);
      if (res.predictions && res.predictions.length > 0) {
        setSelectedSequence(res.predictions[0]);
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setScanLoading(false);
    }
  };

  const handleEvaluate = async () => {
    try {
      const res = await api.evaluateAI(config.dataset_type);
      fetchStatus();
      alert("Evaluation finished successfully!");
    } catch (err) {
      alert(err.message);
    }
  };

  const getStatusColor = (s) => {
    switch (s) {
      case 'ready': return 'green';
      case 'training': return 'orange';
      case 'failed': return 'red';
      default: return 'gray';
    }
  };

  return (
    <div className="space-y-6">
      {/* ── Model Status & Configurations ────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="flex justify-between items-center">
            <h3 className="section-title flex items-center gap-2">
              <Cpu size={18} className="text-orange-500" />
              Hybrid GNN-Transformer Framework
            </h3>
            <Badge variant={getStatusColor(status.status)}>
              {status.status.toUpperCase()}
            </Badge>
          </CardHeader>
          <CardBody className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div className="p-3 bg-gray-50 dark:bg-gray-800/40 rounded-xl">
                <span className="text-ink-muted block mb-1">Dataset Mode</span>
                <span className="font-semibold text-ink dark:text-gray-200">{status.dataset_type}</span>
              </div>
              <div className="p-3 bg-gray-50 dark:bg-gray-800/40 rounded-xl">
                <span className="text-ink-muted block mb-1">Fusion Mode</span>
                <span className="font-semibold text-ink dark:text-gray-200 capitalize">{status.fusion_mode}</span>
              </div>
              <div className="p-3 bg-gray-50 dark:bg-gray-800/40 rounded-xl">
                <span className="text-ink-muted block mb-1">Loss Type</span>
                <span className="font-semibold text-ink dark:text-gray-200 capitalize">{status.loss_type}</span>
              </div>
              <div className="p-3 bg-gray-50 dark:bg-gray-800/40 rounded-xl">
                <span className="text-ink-muted block mb-1">Loss Value</span>
                <span className="font-semibold text-ink dark:text-gray-200 font-mono">
                  {status.train_loss ? status.train_loss.toFixed(4) : 'N/A'}
                </span>
              </div>
            </div>

            {status.status === 'training' && (
              <div className="space-y-2 p-4 bg-orange-500/10 rounded-2xl border border-orange-500/20">
                <div className="flex justify-between text-xs font-semibold text-orange-600 dark:text-orange-400">
                  <span>Training Progress (Epoch {status.current_epoch}/{status.total_epochs})</span>
                  <span>{status.progress}%</span>
                </div>
                <div className="w-full bg-gray-200 dark:bg-gray-800 rounded-full h-2">
                  <div 
                    className="bg-orange-500 h-2 rounded-full transition-all duration-500 ease-out" 
                    style={{ width: `${status.progress}%` }}
                  />
                </div>
                <p className="text-[11px] text-ink-muted animate-pulse">{status.message}</p>
              </div>
            )}

            {status.status !== 'training' && status.message && (
              <p className="text-xs text-ink-muted bg-gray-50 dark:bg-gray-800/20 p-3 rounded-xl">
                {status.message}
              </p>
            )}

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                disabled={loading || status.status === 'training'}
                onClick={handleTrain}
                className="px-4 py-2 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 active:scale-95 disabled:opacity-50 transition-all"
              >
                <Play size={14} /> Train AI Model
              </button>

              <button
                disabled={!status.has_checkpoint || scanLoading}
                onClick={handleScan}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 active:scale-95 disabled:opacity-50 transition-all"
              >
                <Activity size={14} /> Scan Dataset for Anomalies
              </button>

              {status.has_checkpoint && (
                <button
                  onClick={handleEvaluate}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-all"
                >
                  <RefreshCw size={14} /> Evaluate Performance
                </button>
              )}
            </div>
          </CardBody>
        </Card>

        {/* Hyperparameters Config */}
        <Card>
          <CardHeader>
            <h3 className="section-title flex items-center gap-2">
              <Server size={18} className="text-purple-500" />
              AI Hyperparameters
            </h3>
          </CardHeader>
          <CardBody className="space-y-3.5">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-ink-muted">Dataset Template</label>
              <select
                value={config.dataset_type}
                onChange={(e) => setConfig({ ...config, dataset_type: e.target.value })}
                className="w-full text-xs bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-ink dark:text-gray-200 focus:outline-none"
              >
                <option value="HDFS">HDFS (Group by Block ID)</option>
                <option value="BGL">BGL (Sliding Window)</option>
                <option value="Thunderbird">Thunderbird (Sliding Window)</option>
                <option value="OpenStack">OpenStack (Sliding Window)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-ink-muted">Feature Fusion Layer</label>
              <select
                value={config.fusion_mode}
                onChange={(e) => setConfig({ ...config, fusion_mode: e.target.value })}
                className="w-full text-xs bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-ink dark:text-gray-200 focus:outline-none"
              >
                <option value="attention">Attention Fusion (Dynamic)</option>
                <option value="concat">Concatenation & Projection</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-ink-muted">Contrastive Loss Function</label>
              <select
                value={config.loss_type}
                onChange={(e) => setConfig({ ...config, loss_type: e.target.value })}
                className="w-full text-xs bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-ink dark:text-gray-200 focus:outline-none"
              >
                <option value="infonce">InfoNCE Loss (Cosine Similarity)</option>
                <option value="triplet">Triplet Loss (Margin Distance)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-ink-muted">Epochs</label>
              <input
                type="number"
                min="1"
                max="100"
                value={config.epochs}
                onChange={(e) => setConfig({ ...config, epochs: parseInt(e.target.value) })}
                className="w-full text-xs bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-ink dark:text-gray-200 focus:outline-none"
              />
            </div>
          </CardBody>
        </Card>
      </div>

      {/* ── Evaluation Metrics ──────────────────────── */}
      {status.evaluation_report && (
        <Card>
          <CardHeader>
            <h3 className="section-title flex items-center gap-2">
              <BarChart size={18} className="text-purple-500" />
              AI Performance Evaluation Metrics
            </h3>
          </CardHeader>
          <CardBody className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="p-4 bg-gray-50 dark:bg-gray-800/40 rounded-2xl text-center">
              <span className="text-[11px] text-ink-muted block mb-1">Accuracy</span>
              <span className="text-xl font-bold font-mono text-ink dark:text-gray-100">
                {(status.evaluation_report.metrics.accuracy * 100).toFixed(1)}%
              </span>
            </div>
            <div className="p-4 bg-gray-50 dark:bg-gray-800/40 rounded-2xl text-center">
              <span className="text-[11px] text-ink-muted block mb-1">Precision</span>
              <span className="text-xl font-bold font-mono text-ink dark:text-gray-100">
                {(status.evaluation_report.metrics.precision * 100).toFixed(1)}%
              </span>
            </div>
            <div className="p-4 bg-gray-50 dark:bg-gray-800/40 rounded-2xl text-center">
              <span className="text-[11px] text-ink-muted block mb-1">Recall</span>
              <span className="text-xl font-bold font-mono text-ink dark:text-gray-100">
                {(status.evaluation_report.metrics.recall * 100).toFixed(1)}%
              </span>
            </div>
            <div className="p-4 bg-gray-50 dark:bg-gray-800/40 rounded-2xl text-center">
              <span className="text-[11px] text-ink-muted block mb-1">F1-Score</span>
              <span className="text-xl font-bold font-mono text-ink dark:text-gray-100">
                {(status.evaluation_report.metrics.f1_score * 100).toFixed(1)}%
              </span>
            </div>
            <div className="p-4 bg-gray-50 dark:bg-gray-800/40 rounded-2xl text-center">
              <span className="text-[11px] text-ink-muted block mb-1">ROC-AUC</span>
              <span className="text-xl font-bold font-mono text-ink dark:text-gray-100">
                {(status.evaluation_report.metrics.roc_auc * 100).toFixed(1)}%
              </span>
            </div>
          </CardBody>
        </Card>
      )}

      {/* ── Scan Results: Predictions Timeline & Graphs ────── */}
      {scanLoading && (
        <div className="flex items-center justify-center p-12 bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-3xl">
          <div className="flex flex-col items-center gap-3">
            <RefreshCw className="animate-spin text-blue-500" size={32} />
            <p className="text-sm font-semibold text-ink-muted">Running GNN-Transformer Anomaly Scan...</p>
          </div>
        </div>
      )}

      {predictions && !scanLoading && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Anomaly Timeline List */}
          <Card className="lg:col-span-1 max-h-[500px] overflow-y-auto">
            <CardHeader className="flex justify-between items-center">
              <h3 className="section-title">Sequence Timeline</h3>
              <Badge variant="blue">{predictions.predictions.length} Sequences</Badge>
            </CardHeader>
            <CardBody className="space-y-2">
              {predictions.predictions.map((p, idx) => (
                <div
                  key={idx}
                  onClick={() => setSelectedSequence(p)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all ${
                    selectedSequence?.sequenceId === p.sequenceId
                      ? 'border-blue-500 bg-blue-500/5'
                      : p.prediction === 'anomaly'
                      ? 'border-red-500/30 bg-red-500/5'
                      : 'border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/30'
                  }`}
                >
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-xs font-mono truncate max-w-[150px]">
                      {p.sequenceId}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      p.prediction === 'anomaly'
                        ? 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400'
                        : 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400'
                    }`}>
                      {p.prediction.toUpperCase()}
                    </span>
                  </div>
                  <div className="flex justify-between items-center mt-2 text-[10px] text-ink-subtle">
                    <span>Logs: {p.logsCount}</span>
                    <span>Prob: {(p.anomalyProbability * 100).toFixed(0)}%</span>
                  </div>
                </div>
              ))}
            </CardBody>
          </Card>

          {/* Sequence Details, Graph & Confidence Scores */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <h3 className="section-title">Sequence Graph & Event Logs</h3>
            </CardHeader>
            <CardBody className="space-y-4">
              {selectedSequence ? (
                <>
                  <div className="flex justify-between items-center bg-gray-50 dark:bg-gray-800/40 p-4 rounded-2xl border border-gray-100 dark:border-gray-800">
                    <div>
                      <h4 className="text-xs font-semibold text-ink-muted">Selected Sequence ID</h4>
                      <p className="text-sm font-bold font-mono text-ink dark:text-gray-100">{selectedSequence.sequenceId}</p>
                    </div>
                    <div className="text-right">
                      <h4 className="text-xs font-semibold text-ink-muted">Anomaly Confidence</h4>
                      <p className="text-lg font-bold text-orange-500 font-mono">
                        {(selectedSequence.anomalyProbability * 100).toFixed(1)}%
                      </p>
                    </div>
                  </div>

                  {/* SVG Node Link Graph Visualization */}
                  <div className="border border-gray-100 dark:border-gray-800 rounded-2xl p-4 bg-gray-50/50 dark:bg-gray-900/50 flex flex-col items-center">
                    <h5 className="text-[10px] font-semibold text-ink-muted self-start mb-2">Sequential Transition Graph</h5>
                    <svg className="w-full max-w-[500px] h-[100px]" viewBox="0 0 500 100">
                      {/* Render lines */}
                      {selectedSequence.events.map((evt, i) => {
                        if (i === selectedSequence.events.length - 1) return null;
                        const x1 = 40 + i * (420 / Math.max(1, selectedSequence.events.length - 1));
                        const x2 = 40 + (i + 1) * (420 / Math.max(1, selectedSequence.events.length - 1));
                        return (
                          <line
                            key={`l-${i}`}
                            x1={x1}
                            y1={50}
                            x2={x2}
                            y2={50}
                            stroke={selectedSequence.prediction === 'anomaly' ? '#ef4444' : '#3b82f6'}
                            strokeWidth="2"
                            strokeDasharray="4"
                          />
                        );
                      })}
                      {/* Render nodes */}
                      {selectedSequence.events.map((evt, i) => {
                        const x = 40 + i * (420 / Math.max(1, selectedSequence.events.length - 1));
                        const isNodeAnomalous = selectedSequence.prediction === 'anomaly' && i === selectedSequence.events.length - 1;
                        return (
                          <g key={`g-${evt.id}`}>
                            <circle
                              cx={x}
                              cy={50}
                              r={isNodeAnomalous ? "10" : "7"}
                              fill={isNodeAnomalous ? "#ef4444" : "#10b981"}
                              stroke="#fff"
                              strokeWidth="2"
                              className={isNodeAnomalous ? "animate-pulse" : ""}
                            />
                            <text
                              x={x}
                              y={35}
                              fontSize="8"
                              textAnchor="middle"
                              fill="#6b7280"
                              fontWeight="bold"
                            >
                              E{i+1}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                    <div className="flex gap-4 text-[10px] text-ink-subtle mt-2">
                      <span className="flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-green-500" /> Normal Event
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" /> Anomalous Transition Node
                      </span>
                    </div>
                  </div>

                  {/* Log Event Text List */}
                  <div className="space-y-2">
                    <h5 className="text-[11px] font-semibold text-ink-muted">Raw Sequence Logs</h5>
                    <div className="space-y-1.5 max-h-[200px] overflow-y-auto font-mono text-[10px] bg-gray-900 text-gray-200 p-3 rounded-xl border border-gray-800">
                      {selectedSequence.events.map((evt, idx) => (
                        <div key={evt.id} className="flex gap-2 py-0.5 border-b border-gray-800/40 last:border-0">
                          <span className="text-gray-500">[{idx+1}]</span>
                          <span className="text-gray-400">{evt.timestamp.substring(11, 19)}</span>
                          <span className="text-white truncate">{evt.rawText}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-center py-12 text-ink-subtle">
                  Select a sequence from the timeline to inspect graph models.
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
}
