/**
 * TrendAnalysisEngine
 * --------------------
 * Analyses frequency trends across log patterns, components, and failure types.
 * Handles queries like "most common error", "error distribution",
 * "component failure trends", "replication failure trends".
 */
class TrendAnalysisEngine {
  execute(query, documents) {
    const q = query.toLowerCase();

    // ── Error / Warning Trend ────────────────────────────────────────────────
    if (/\berror\b|\bfailure\b/i.test(query)) {
      return this._patternTrend(documents, 'ERROR', 'error/failure');
    }
    if (/\bwarn/i.test(query)) {
      return this._patternTrend(documents, 'WARN', 'warning');
    }

    // ── Component Failure Trend ──────────────────────────────────────────────
    if (/\bcomponent\b/i.test(query)) {
      return this._componentTrend(documents);
    }

    // ── Replication Failure Trend ─────────────────────────────────────────────
    if (/\breplication\b/i.test(query)) {
      const repDocs = documents.filter(d => d.rawText.toLowerCase().includes('replication'));
      return this._patternTrend(repDocs.length > 0 ? repDocs : documents, null, 'replication');
    }

    // ── Generic trend: all patterns ──────────────────────────────────────────
    return this._patternTrend(documents, null, 'log');
  }

  _patternTrend(docs, levelFilter, label) {
    let targetDocs = docs;
    if (levelFilter) {
      targetDocs = docs.filter(d =>
        d.metadata?.log_level === levelFilter || d.rawText.toUpperCase().includes(levelFilter)
      );
    }

    if (targetDocs.length === 0) {
      return { answer: `No ${label} patterns found in the dataset.`, data: null, operation: 'trend' };
    }

    // Normalize and count patterns
    const patternFreq = new Map();
    targetDocs.forEach(d => {
      const key = d.rawText.substring(0, 100).toLowerCase()
        .replace(/\d+/g, 'N')
        .replace(/blk_?-?N/g, 'blk_N')
        .replace(/\b\d{1,3}(\.\d{1,3}){3}\b/g, 'IP')
        .trim();
      patternFreq.set(key, (patternFreq.get(key) || 0) + 1);
    });

    const sorted = [...patternFreq.entries()].sort((a, b) => b[1] - a[1]);
    const [topPattern, topCount] = sorted[0];

    const list = sorted.slice(0, 7).map(([text, cnt], i) =>
      `  ${i + 1}. "${text}" — **${cnt}** occurrences`
    ).join('\n');

    return {
      answer: `**${label.charAt(0).toUpperCase() + label.slice(1)} Trend Analysis** (${targetDocs.length} total ${label} entries):\n\nMost common pattern:\n**"${topPattern}"** — occurring **${topCount} times**\n\n**All Patterns (ranked by frequency):**\n${list}`,
      data: {
        totalEntries: targetDocs.length,
        topPattern,
        topCount,
        ranking: sorted.slice(0, 10).map(([v, c]) => ({ pattern: v, count: c })),
      },
      operation: 'trend',
    };
  }

  _componentTrend(docs) {
    const compErrors = new Map();
    docs.forEach(d => {
      const comp = d.metadata?.component;
      const level = d.metadata?.log_level;
      if (comp && (level === 'ERROR' || level === 'WARN' || level === 'FATAL')) {
        compErrors.set(comp, (compErrors.get(comp) || 0) + 1);
      }
    });

    const sorted = [...compErrors.entries()].sort((a, b) => b[1] - a[1]);
    if (sorted.length === 0) {
      return { answer: 'No component failure trends found.', data: null, operation: 'trend' };
    }

    const list = sorted.map(([comp, cnt], i) =>
      `  ${i + 1}. **${comp}** — ${cnt} issues`
    ).join('\n');

    return {
      answer: `**Component Failure Trends:**\n${list}`,
      data: { ranking: sorted.map(([v, c]) => ({ component: v, issueCount: c })) },
      operation: 'trend',
    };
  }
}

export default new TrendAnalysisEngine();
