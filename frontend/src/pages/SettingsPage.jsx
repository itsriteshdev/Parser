import React, { useState } from 'react';
import { Sliders, Activity, Info, Moon, Sun, Trash2, CheckCircle2, ShieldAlert, GitBranch } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';

export default function SettingsPage() {
  const {
    darkMode, setDarkMode,
    stats, handleClearDB,
    // Config states
    topK, setTopK,
    semanticW, setSemanticW,
    structureW, setStructureW,
    parameterW, setParameterW,
    model, setModel,
    temperature, setTemperature,
    maxTokens, setMaxTokens,
  } = useApp();

  const [resetConfirm, setResetConfirm] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  const handleResetClick = async () => {
    if (!resetConfirm) {
      setResetConfirm(true);
      return;
    }

    try {
      await handleClearDB();
      setSuccessMsg('Vector database reset successfully.');
      setResetConfirm(false);
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      console.error('Reset failed:', err);
    }
  };

  const engineTypes = [
    { name: 'COUNT', type: 'Math Engine', desc: 'Bypasses LLM. Counts log frequencies/occurrences based on queries.' },
    { name: 'AGGREGATION', type: 'Math Engine', desc: 'Bypasses LLM. Groups parameters, ranks component events.' },
    { name: 'TREND_ANALYSIS', type: 'Frequence Engine', desc: 'Bypasses LLM. Evaluates chronologic occurrence trends.' },
    { name: 'CRITICAL_EVENT', type: 'Alert Engine', desc: 'Bypasses LLM. Scores events (ERROR = 10, WARN = 5).' },
    { name: 'LOG_SEARCH', type: 'Hybrid Index', desc: 'Bypasses LLM. Performs BM25 + dense vector document filters.' },
    { name: 'SUMMARY', type: 'RAG Pipeline', desc: 'Invokes FLAN-T5-base to cluster and summarize logs.' },
    { name: 'ROOT_CAUSE', type: 'RAG Pipeline', desc: 'Invokes FLAN-T5-base on two-stage retrieval path for debugging.' },
  ];

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-fade-in">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* ── Left Column: Config Panels ───────────────────────────── */}
        <div className="space-y-6">
          {/* Weights sliders */}
          <Card>
            <CardHeader>
              <h3 className="section-title flex items-center gap-2">
                <Sliders size={18} className="text-primary-500" />
                Hybrid Embedding Weights
              </h3>
            </CardHeader>
            <CardBody className="space-y-4">
              <p className="text-xs text-ink-muted leading-relaxed">
                Tweak embedding weights to prioritize semantic search vs structure matching vs parameter extraction.
              </p>

              {[
                { label: 'Semantic Weight', desc: 'Prioritizes content similarities and text meaning', val: semanticW, set: setSemanticW },
                { label: 'Structure Weight', desc: 'Prioritizes exact log formatting, signatures, and tokens', val: structureW, set: setStructureW },
                { label: 'Parameter Weight', desc: 'Prioritizes specific metrics, IDs, variables, and IPs', val: parameterW, set: setParameterW },
              ].map(({ label, desc, val, set }) => (
                <div key={label} className="space-y-1 bg-gray-50/50 dark:bg-gray-800/40 p-3 rounded-xl border border-gray-100 dark:border-gray-800/60">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-ink dark:text-gray-200">{label}</span>
                    <span className="font-bold text-primary-500 font-mono text-sm">{parseFloat(val).toFixed(1)}</span>
                  </div>
                  <p className="text-[10px] text-ink-subtle">{desc}</p>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.1"
                    value={val}
                    onChange={(e) => set(e.target.value)}
                    className="w-full mt-2"
                  />
                </div>
              ))}
            </CardBody>
          </Card>

          {/* Model configurations */}
          <Card>
            <CardHeader>
              <h3 className="section-title flex items-center gap-2">
                <Activity size={18} className="text-primary-500" />
                Generation Config
              </h3>
            </CardHeader>
            <CardBody className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-ink dark:text-gray-300 block mb-1">RAG Inference Model</label>
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs rounded-xl px-3 py-2.5 text-ink dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-primary-500"
                >
                  <option value="Xenova/flan-t5-base">Xenova/flan-t5-base (768-d hybrid)</option>
                  <option value="Xenova/flan-t5-small">Xenova/flan-t5-small (faster)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-ink dark:text-gray-300 block mb-1">Retrieval Top-K</label>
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
                  <label className="text-xs font-semibold text-ink dark:text-gray-300 block mb-1">Temperature</label>
                  <input
                    type="number"
                    min={0}
                    max={1}
                    step={0.1}
                    value={temperature}
                    onChange={(e) => setTemperature(e.target.value)}
                    className="w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs rounded-xl px-3 py-2 text-ink dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-primary-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-ink dark:text-gray-300 block mb-1">Max Generation Tokens</label>
                <input
                  type="number"
                  min={50}
                  max={300}
                  value={maxTokens}
                  onChange={(e) => setMaxTokens(e.target.value)}
                  className="w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs rounded-xl px-3 py-2 text-ink dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-primary-500"
                />
              </div>
            </CardBody>
          </Card>
        </div>

        {/* ── Right Column: App Settings & DB Manager ────────────── */}
        <div className="space-y-6">
          {/* General preference config */}
          <Card>
            <CardHeader>
              <h3 className="section-title">Application Preferences</h3>
            </CardHeader>
            <CardBody className="space-y-4">
              {/* Theme preference */}
              <div className="flex justify-between items-center bg-gray-50/50 dark:bg-gray-800/40 p-3 rounded-xl border border-gray-100 dark:border-gray-800/60">
                <div>
                  <p className="text-xs font-semibold text-ink dark:text-gray-200">Active Theme</p>
                  <p className="text-[10px] text-ink-subtle">Toggle light or dark interface styling</p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setDarkMode(v => !v)}
                  className="px-3"
                >
                  {darkMode ? (
                    <>
                      <Sun size={14} className="text-yellow-500" />
                      <span>Light Theme</span>
                    </>
                  ) : (
                    <>
                      <Moon size={14} className="text-gray-600" />
                      <span>Dark Theme</span>
                    </>
                  )}
                </Button>
              </div>

              {/* Index Manager */}
              <div className="bg-gray-50/50 dark:bg-gray-800/40 p-3 rounded-xl border border-gray-100 dark:border-gray-800/60 space-y-3">
                <div>
                  <p className="text-xs font-semibold text-ink dark:text-gray-200">Vector Index Control</p>
                  <p className="text-[10px] text-ink-subtle">Reset the vector memory storage. This action deletes all indexes permanently.</p>
                </div>

                {successMsg && (
                  <div className="flex items-center gap-1.5 p-2 rounded bg-green-50 dark:bg-green-950/20 text-green-600 dark:text-green-400 text-xs">
                    <CheckCircle2 size={12} />
                    <span>{successMsg}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    variant={resetConfirm ? 'destructive' : 'orange'}
                    size="sm"
                    onClick={handleResetClick}
                    className="text-xs flex items-center gap-1.5"
                    disabled={!stats || stats.totalDocuments === 0}
                  >
                    <Trash2 size={13} />
                    <span>{resetConfirm ? 'Click to Confirm Clear' : 'Reset Database'}</span>
                  </Button>
                  {resetConfirm && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setResetConfirm(false)}
                      className="text-xs"
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </div>
            </CardBody>
          </Card>

          {/* Engine Routing Schema Notice */}
          <Card>
            <CardHeader>
              <h3 className="section-title flex items-center gap-2">
                <GitBranch size={16} className="text-primary-500" />
                11-Intent Router Guide
              </h3>
            </CardHeader>
            <CardBody className="p-0 max-h-[300px] overflow-y-auto">
              <div className="divide-y divide-gray-100 dark:divide-gray-800">
                {engineTypes.map(engine => (
                  <div key={engine.name} className="p-3 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-ink dark:text-gray-300 font-mono text-[11px]">{engine.name}</span>
                      <Badge variant={engine.type === 'Math Engine' ? 'cyan' : engine.type === 'RAG Pipeline' ? 'purple' : 'orange'}>
                        {engine.type}
                      </Badge>
                    </div>
                    <p className="text-[10px] text-ink-muted mt-1 leading-relaxed">{engine.desc}</p>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
