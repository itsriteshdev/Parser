/**
 * TimelineEngineService — Upgraded
 * ---------------------------------
 * Handles temporal sequence queries (before/after/between events).
 * Improvement: extracts target event keywords from the query itself
 * to find the best anchor event, rather than hardcoded position guessing.
 */
class TimelineEngineService {
  execute(query, documents) {
    const isBefore = /\bbefore\b/i.test(query);
    const isAfter = /\bafter\b/i.test(query);
    const windowSize = 7;

    // Extract event keywords from the query (strip common stop-words)
    const stopWords = new Set(['what', 'happened', 'before', 'after', 'the', 'show', 'me', 'log', 'logs', 'events', 'event', 'sequence', 'a', 'an', 'of', 'for', 'to', 'in', 'is', 'was']);
    const eventKeywords = query.toLowerCase()
      .split(/\W+/)
      .filter(w => w.length > 2 && !stopWords.has(w));

    // Find anchor event by keyword overlap
    let bestAnchorIdx = -1;
    let bestOverlap = 0;
    for (let i = 0; i < documents.length; i++) {
      const text = documents[i].rawText.toLowerCase();
      const overlap = eventKeywords.filter(kw => text.includes(kw)).length;
      if (overlap > bestOverlap) {
        bestOverlap = overlap;
        bestAnchorIdx = i;
      }
    }

    if (bestAnchorIdx === -1) {
      bestAnchorIdx = Math.floor(documents.length / 2);
    }

    // Determine slice bounds
    let start, end;
    if (isBefore) {
      start = Math.max(0, bestAnchorIdx - windowSize);
      end = bestAnchorIdx + 1;
    } else if (isAfter) {
      start = bestAnchorIdx;
      end = Math.min(documents.length, bestAnchorIdx + windowSize + 1);
    } else {
      // Default: show events around anchor
      start = Math.max(0, bestAnchorIdx - Math.floor(windowSize / 2));
      end = Math.min(documents.length, bestAnchorIdx + Math.ceil(windowSize / 2) + 1);
    }

    const sequenceDocs = documents.slice(start, end);
    const direction = isBefore ? 'Preceding' : isAfter ? 'Succeeding' : 'Surrounding';

    const timelineStream = sequenceDocs.map((d, idx) => {
      const lvl = d.metadata?.log_level || '?';
      const comp = d.metadata?.component || '';
      const isAnchor = (start + idx) === bestAnchorIdx;
      const marker = isAnchor ? '  ← **[ANCHOR EVENT]**' : '';
      return `  [${start + idx + 1}] [${lvl}] ${comp ? `[${comp}] ` : ''}${d.rawText.substring(0, 180)}${marker}`;
    }).join('\n\n');

    return {
      answer: `**Log Timeline — ${direction} Events (${sequenceDocs.length} entries):**\n\n${timelineStream}`,
      data: { sequenceCount: sequenceDocs.length, anchorIndex: bestAnchorIdx, direction },
      operation: 'timeline',
    };
  }
}

export default new TimelineEngineService();
