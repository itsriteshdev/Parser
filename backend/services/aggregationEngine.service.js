/**
 * AggregationEngineService — Production-Grade
 * --------------------------------------------
 * Dedicated engine for exact log aggregations. Bypasses LLM entirely.
 *
 * Supported operations:
 *   1. COUNT        — Exact record counting with level/component filtering
 *   2. GROUP_BY     — Which component/block had the most/least X
 *   3. TOP_N        — Top N values by frequency
 *   4. FREQUENCY    — Most/least common error/warning/failure
 *   5. STATISTICS   — Distribution, percentages, breakdowns
 */
class AggregationEngineService {

  /**
   * Execute an aggregation query against the indexed documents.
   * @param {string} query          — Natural language query
   * @param {object[]} documents    — All indexed documents from vectorstore
   * @param {object} parsedFilters  — Pre-extracted metadata filters (level, component, block_id)
   * @returns {{ answer: string, data: object, operation: string }}
   */
  execute(query, documents, parsedFilters = {}) {
    const q = query.toLowerCase();

    // Step 1: Apply metadata pre-filters
    let docs = this._applyFilters(documents, parsedFilters);

    // ── COUNT ──────────────────────────────────────────────────────────────
    if (/\bhow many\b|\bcount\b|\btotal (number|logs|records|errors|warns)\b/i.test(query)) {
      return this._handleCount(q, docs);
    }

    // ── GROUP-BY / WHICH-X-HAD-MOST ───────────────────────────────────────
    if (/\bwhich (component|block|node|server|process|thread)\b/i.test(query) || /\bgroup by\b/i.test(query)) {
      return this._handleGroupBy(q, docs);
    }

    // ── TOP-N ─────────────────────────────────────────────────────────────
    if (/\btop \d+\b/i.test(query)) {
      return this._handleTopN(q, docs);
    }

    // ── MOST/LEAST FREQUENT (FREQUENCY) ────────────────────────────────────
    if (/\bmost (common|frequent|recurring)\b/i.test(query) || /\bleast (common|frequent)\b/i.test(query)) {
      return this._handleFrequency(q, docs);
    }

    // ── STATISTICS / DISTRIBUTION ──────────────────────────────────────────
    if (/\bdistribution\b|\bstatistic/i.test(query) || /\bpercentage\b/i.test(query)) {
      return this._handleDistribution(docs);
    }

    // ── FALLBACK ───────────────────────────────────────────────────────────
    return {
      answer: `Dataset contains **${docs.length} matching log entries**. Try: "how many ERROR logs?", "most common warning", "top 5 failing components", or "which component had the most errors?"`,
      data: { count: docs.length },
      operation: 'fallback',
    };
  }

  // ─── COUNT HANDLER ──────────────────────────────────────────────────────────

  _handleCount(q, docs) {
    // Match level keywords (ERROR, WARN, INFO, DEBUG, FATAL)
    const levelMatch = q.match(/\b(error|warn|warning|info|debug|fatal)\b/i);
    // Match component keywords
    const compMatch = q.match(/\b(packetresponder|datanode|namenode|fsnamesystem|dataxceiver|blockmanager|journalnode|dfsclient)\b/i);

    let filtered = docs;
    let label = 'total records';

    if (levelMatch) {
      const lvl = levelMatch[1].toUpperCase() === 'WARNING' ? 'WARN' : levelMatch[1].toUpperCase();
      filtered = docs.filter(d => (d.metadata?.log_level === lvl) || d.rawText.toUpperCase().includes(lvl));
      label = `${lvl} logs`;
    }

    if (compMatch) {
      const comp = compMatch[1].toLowerCase();
      filtered = filtered.filter(d =>
        d.rawText.toLowerCase().includes(comp) ||
        (d.metadata?.component && d.metadata.component.toLowerCase().includes(comp))
      );
      label = compMatch ? `${compMatch[1]} ${label}` : label;
    }

    return {
      answer: `Found exactly **${filtered.length} ${label}** in the dataset.`,
      data: { count: filtered.length, label, totalDataset: docs.length },
      operation: 'count',
    };
  }

  // ─── GROUP-BY HANDLER ───────────────────────────────────────────────────────

  _handleGroupBy(q, docs) {
    const isBlock = /\bblock|blk\b/i.test(q);
    const isThread = /\bthread\b/i.test(q);
    const isLevelGroup = /\blevel\b/i.test(q);

    let targetField, fieldLabel;
    if (isBlock)           { targetField = 'block_id';   fieldLabel = 'Block'; }
    else if (isThread)     { targetField = 'thread_name'; fieldLabel = 'Thread'; }
    else if (isLevelGroup) { targetField = 'log_level';   fieldLabel = 'Log Level'; }
    else                   { targetField = 'component';   fieldLabel = 'Component'; }

    // Only look at error-context if query says "most errors" / "most warnings"
    const levelFilter = q.match(/most (errors?|warnings?|warns?|failures?)/i);
    let targetDocs = docs;
    if (levelFilter) {
      const filterLevel = levelFilter[1].startsWith('error') ? 'ERROR' : levelFilter[1].startsWith('warn') ? 'WARN' : null;
      if (filterLevel) {
        targetDocs = docs.filter(d => d.metadata?.log_level === filterLevel || d.rawText.toUpperCase().includes(filterLevel));
      }
    }

    const freqMap = new Map();
    targetDocs.forEach(d => {
      let val = d.metadata?.[targetField];
      if (!val && isBlock) val = d.rawText.match(/\bblk_?-?\d+\b/i)?.[0];
      if (!val && !isBlock && !isThread && !isLevelGroup) val = d.metadata?.component;
      if (val) freqMap.set(val, (freqMap.get(val) || 0) + 1);
    });

    const sorted = [...freqMap.entries()].sort((a, b) => b[1] - a[1]);
    if (sorted.length === 0) {
      return { answer: `No ${fieldLabel.toLowerCase()} data found in the indexed logs.`, data: null, operation: 'groupBy' };
    }

    const [topEntity, topCount] = sorted[0];
    const list = sorted.slice(0, 10).map(([ent, cnt], i) => `  ${i + 1}. **${ent}** — ${cnt} occurrences`).join('\n');

    return {
      answer: `The ${fieldLabel.toLowerCase()} with the most occurrences is **"${topEntity}"** with **${topCount} log entries**.\n\n**${fieldLabel} Ranking:**\n${list}`,
      data: { topEntity, topCount, ranking: sorted.slice(0, 10).map(([v, c]) => ({ value: v, count: c })) },
      operation: 'groupBy',
    };
  }

  // ─── TOP-N HANDLER ──────────────────────────────────────────────────────────

  _handleTopN(q, docs) {
    const nMatch = q.match(/\btop (\d+)\b/i);
    const n = nMatch ? parseInt(nMatch[1]) : 5;

    const isErrors = /\berror|failure|critical\b/i.test(q);
    const isWarn = /\bwarn/i.test(q);
    const isComponent = /\bcomponent|failing\b/i.test(q);

    if (isComponent) {
      // Top N components by frequency
      const freqMap = new Map();
      const targetDocs = isErrors
        ? docs.filter(d => d.metadata?.log_level === 'ERROR' || d.rawText.toUpperCase().includes('ERROR'))
        : docs;

      targetDocs.forEach(d => {
        const comp = d.metadata?.component;
        if (comp) freqMap.set(comp, (freqMap.get(comp) || 0) + 1);
      });

      const sorted = [...freqMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
      const list = sorted.map(([comp, cnt], i) => `  ${i + 1}. **${comp}** — ${cnt} occurrences`).join('\n');

      return {
        answer: `**Top ${n} Failing Components:**\n${list}`,
        data: { ranking: sorted.map(([v, c]) => ({ value: v, count: c })) },
        operation: 'topN',
      };
    }

    // Top N errors/warnings/failures by text frequency
    let targetDocs = docs;
    let label = 'log entries';
    if (isErrors) {
      targetDocs = docs.filter(d => d.metadata?.log_level === 'ERROR' || d.rawText.toUpperCase().includes('ERROR'));
      label = 'errors/failures';
    } else if (isWarn) {
      targetDocs = docs.filter(d => d.metadata?.log_level === 'WARN');
      label = 'warnings';
    }

    // Deduplicate by normalized content
    const textFreq = new Map();
    targetDocs.forEach(d => {
      const key = d.rawText.substring(0, 120).toLowerCase().replace(/\d+/g, 'N').trim();
      textFreq.set(key, (textFreq.get(key) || 0) + 1);
    });

    const sorted = [...textFreq.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
    const list = sorted.map(([text, cnt], i) => `  ${i + 1}. "${text}" — ${cnt} occurrences`).join('\n');

    return {
      answer: `**Top ${n} Most Common ${label}:**\n${list}`,
      data: { ranking: sorted.map(([v, c]) => ({ value: v, count: c })) },
      operation: 'topN',
    };
  }

  // ─── FREQUENCY / TREND HANDLER ──────────────────────────────────────────────

  _handleFrequency(q, docs) {
    const isError = /\berror|failure\b/i.test(q);
    const isWarn = /\bwarn/i.test(q);
    const isBlock = /\bblock\b/i.test(q);

    let targetDocs = docs;
    let fieldLabel = 'log pattern';

    if (isError) {
      targetDocs = docs.filter(d => d.metadata?.log_level === 'ERROR' || d.rawText.toUpperCase().includes('ERROR'));
      fieldLabel = 'error';
    } else if (isWarn) {
      targetDocs = docs.filter(d => d.metadata?.log_level === 'WARN' || d.rawText.toUpperCase().includes('WARN'));
      fieldLabel = 'warning';
    }

    if (isBlock) {
      // Block failure frequency
      const blockFreq = new Map();
      targetDocs.forEach(d => {
        const blk = d.metadata?.block_id || d.rawText.match(/\bblk_?-?\d+\b/i)?.[0];
        if (blk) blockFreq.set(blk, (blockFreq.get(blk) || 0) + 1);
      });

      const sorted = [...blockFreq.entries()].sort((a, b) => b[1] - a[1]);
      if (sorted.length > 0) {
        const list = sorted.slice(0, 5).map(([blk, cnt], i) => `  ${i + 1}. **${blk}** — ${cnt} failures`).join('\n');
        return {
          answer: `**Most Frequent Block Failures:**\n${list}`,
          data: { ranking: sorted.slice(0, 10).map(([v, c]) => ({ value: v, count: c })) },
          operation: 'frequency',
        };
      }
    }

    // Text pattern frequency (normalized)
    const textFreq = new Map();
    targetDocs.forEach(d => {
      const key = d.rawText.substring(0, 100).toLowerCase().replace(/\d+/g, 'N').replace(/blk_?-?N/g, 'blk_N').trim();
      textFreq.set(key, (textFreq.get(key) || 0) + 1);
    });

    const sorted = [...textFreq.entries()].sort((a, b) => b[1] - a[1]);
    if (sorted.length > 0) {
      const [topPattern, topCount] = sorted[0];
      const list = sorted.slice(0, 5).map(([text, cnt], i) => `  ${i + 1}. "${text}" — ${cnt} occurrences`).join('\n');
      return {
        answer: `The most common ${fieldLabel} is:\n**"${topPattern}"** — occurring **${topCount} times**.\n\n**Top 5 ${fieldLabel} patterns:**\n${list}`,
        data: { topPattern, topCount, ranking: sorted.slice(0, 10).map(([v, c]) => ({ value: v, count: c })) },
        operation: 'frequency',
      };
    }

    return { answer: `No ${fieldLabel} patterns found.`, data: null, operation: 'frequency' };
  }

  // ─── DISTRIBUTION / STATISTICS HANDLER ──────────────────────────────────────

  _handleDistribution(docs) {
    const levelDist = { ERROR: 0, WARN: 0, INFO: 0, DEBUG: 0, FATAL: 0 };
    const componentDist = new Map();

    docs.forEach(d => {
      const lvl = d.metadata?.log_level;
      if (lvl && levelDist[lvl] !== undefined) levelDist[lvl]++;

      const comp = d.metadata?.component;
      if (comp) componentDist.set(comp, (componentDist.get(comp) || 0) + 1);
    });

    const levelLines = Object.entries(levelDist)
      .filter(([, c]) => c > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([lvl, cnt]) => {
        const pct = ((cnt / docs.length) * 100).toFixed(1);
        return `  • **${lvl}**: ${cnt} (${pct}%)`;
      })
      .join('\n');

    const compSorted = [...componentDist.entries()].sort((a, b) => b[1] - a[1]);
    const compLines = compSorted.slice(0, 8).map(([comp, cnt]) => {
      const pct = ((cnt / docs.length) * 100).toFixed(1);
      return `  • **${comp}**: ${cnt} (${pct}%)`;
    }).join('\n');

    return {
      answer: `**Log Level Distribution** (${docs.length} total):\n${levelLines || '  No level data.'}\n\n**Component Distribution:**\n${compLines || '  No component data.'}`,
      data: { levelDist, componentDist: compSorted.slice(0, 10).map(([v, c]) => ({ value: v, count: c })) },
      operation: 'distribution',
    };
  }

  // ─── UTILITY ────────────────────────────────────────────────────────────────

  _applyFilters(documents, filters) {
    if (!filters || Object.keys(filters).length === 0) return documents;

    return documents.filter(doc => {
      const meta = doc.metadata || {};
      if (filters.log_level && meta.log_level && meta.log_level !== filters.log_level) return false;
      if (filters.component && meta.component && !meta.component.toLowerCase().includes(filters.component.toLowerCase())) return false;
      if (filters.block_id && meta.block_id && !meta.block_id.toLowerCase().includes(filters.block_id.toLowerCase())) return false;
      return true;
    });
  }
}

export default new AggregationEngineService();
