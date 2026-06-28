import React, { useState } from 'react';
import { Eye, Info, X } from 'lucide-react';
import { Card, CardHeader, CardBody } from './ui/Card';

export default function TokenViewer({ tokens, signature }) {
  const [selectedToken, setSelectedToken] = useState(null);

  if (!tokens || tokens.length === 0) {
    return (
      <div className="text-center py-6 text-ink-muted text-xs">
        No token data available. Submit a query to inspect.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Signature Panel */}
      {signature && (
        <Card className="bg-primary-50/10 dark:bg-orange-950/5 border-primary-100 dark:border-orange-950/20">
          <CardBody className="p-4">
            <h4 className="text-[10px] font-bold text-primary-500 uppercase tracking-wider mb-2">
              Structure Signature
            </h4>
            <div className="font-mono text-[11px] bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 p-2.5 rounded-lg max-h-20 overflow-y-auto break-all text-ink dark:text-gray-300">
              {signature}
            </div>
          </CardBody>
        </Card>
      )}

      {/* Grid of Tokens */}
      <Card>
        <CardBody className="p-4 space-y-3">
          <h4 className="text-xs font-bold text-ink dark:text-gray-200 flex items-center gap-1.5">
            <Eye size={14} className="text-primary-500" />
            Parser-Free Token Grid
          </h4>
          <p className="text-[10px] text-ink-muted mt-0.5">
            Click on any token tag to inspect classifier parameters and offsets.
          </p>

          <div className="flex flex-wrap gap-1 bg-gray-50 dark:bg-slate-900/60 p-3 rounded-xl max-h-48 overflow-y-auto">
            {tokens.map((token, idx) => {
              const isSelected = selectedToken?.index === token.index;
              const level = token.type?.toUpperCase();
              
              let tokenClass = 'border-gray-200 bg-white text-ink dark:bg-slate-800 dark:border-slate-700';
              if (level === 'WORD') tokenClass = 'bg-green-50 border-green-200 text-green-700 dark:bg-green-950/20 dark:border-green-900/50 dark:text-green-400';
              if (level === 'NUMBER') tokenClass = 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/20 dark:border-blue-900/50 dark:text-blue-400';
              if (level === 'SYMBOL') tokenClass = 'bg-red-50 border-red-200 text-red-700 dark:bg-red-950/20 dark:border-red-900/50 dark:text-red-400';

              return (
                <span
                  key={idx}
                  className={`inline-block px-2 py-0.5 border rounded text-[11px] font-mono cursor-pointer transition-all duration-150
                    ${tokenClass}
                    ${isSelected ? 'scale-105 ring-2 ring-primary-500 shadow-md font-bold' : 'hover:scale-102'}
                  `}
                  onClick={() => setSelectedToken(token)}
                >
                  {token.token}
                </span>
              );
            })}
          </div>
        </CardBody>
      </Card>

      {/* Token Details Panel */}
      {selectedToken && (
        <Card className="bg-gray-50/50 dark:bg-slate-900/40 relative border-primary-200/50 dark:border-primary-900/20">
          <CardBody className="p-4 flex items-start gap-3">
            <div className="p-2 rounded-full bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 text-ink-muted shrink-0">
              <Info size={14} className="text-primary-500" />
            </div>

            <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-[10px] text-ink-muted block">Token Index</span>
                <span className="font-mono font-bold text-ink dark:text-gray-200">{selectedToken.index}</span>
              </div>
              <div>
                <span className="text-[10px] text-ink-muted block">Raw Token</span>
                <span className="font-mono font-bold text-ink dark:text-gray-200">"{selectedToken.token}"</span>
              </div>
              <div>
                <span className="text-[10px] text-ink-muted block">Cleaned Token</span>
                <span className="font-mono font-bold text-ink dark:text-gray-200">"{selectedToken.cleanToken}"</span>
              </div>
              <div>
                <span className="text-[10px] text-ink-muted block">Classifier Type</span>
                <span className={`inline-block mt-0.5 px-2 py-0.25 text-[10px] font-mono font-semibold rounded border
                  ${selectedToken.type === 'WORD' ? 'bg-green-50 border-green-200 text-green-700 dark:bg-green-950/20 dark:border-green-900/50 dark:text-green-400' :
                    selectedToken.type === 'NUMBER' ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/20 dark:border-blue-900/50 dark:text-blue-400' :
                    'bg-red-50 border-red-200 text-red-700 dark:bg-red-950/20 dark:border-red-900/50 dark:text-red-400'}
                `}>
                  {selectedToken.type}
                </span>
              </div>
            </div>

            <button
              onClick={() => setSelectedToken(null)}
              className="text-ink-subtle hover:text-ink transition-colors p-1"
            >
              <X size={14} />
            </button>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
