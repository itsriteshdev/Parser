/**
 * CriticalEventAnalysisEngine
 * ----------------------------
 * Scores every log entry by severity using level weights + keyword boosting,
 * then ranks them descending to return the Top-N most critical events.
 *
 * Severity Rules:
 *   ERROR = 10,  WARN = 5,  INFO = 1,  DEBUG = 0
 *
 * Keyword Boost Table:
 *   timeout                          = +10
 *   replication failed               = +9
 *   metadata synchronization failed  = +8
 *   unable                           = +8
 *   failed                           = +7
 *   exception                        = +7
 *   connection refused               = +6
 *   out of memory                    = +6
 *   network latency                  = +4
 *   denied                           = +5
 *   lost                             = +5
 *   corrupt                          = +6
 */
class CriticalEventAnalysisEngine {
  constructor() {
    this.levelWeights = {
      FATAL: 15,
      ERROR: 10,
      WARN: 5,
      INFO: 1,
      DEBUG: 0,
      TRACE: 0,
    };

    // Ordered from highest to lowest boost to prevent double-counting substrings
    this.keywordBoosts = [
      { pattern: /\btimeout\b/i,                          boost: 10 },
      { pattern: /\breplication failed\b/i,               boost: 9 },
      { pattern: /\bmetadata synchronization failed\b/i,  boost: 8 },
      { pattern: /\bunable\b/i,                           boost: 8 },
      { pattern: /\bout of memory\b/i,                    boost: 6 },
      { pattern: /\bcorrupt(ed|ion)?\b/i,                 boost: 6 },
      { pattern: /\bconnection refused\b/i,               boost: 6 },
      { pattern: /\bexception\b/i,                        boost: 7 },
      { pattern: /\bfailed\b/i,                           boost: 7 },
      { pattern: /\bdenied\b/i,                           boost: 5 },
      { pattern: /\blost\b/i,                             boost: 5 },
      { pattern: /\bnetwork latency\b/i,                  boost: 4 },
      { pattern: /\berror\b/i,                            boost: 3 },
      { pattern: /\bwarn(ing)?\b/i,                       boost: 2 },
    ];
  }

  /**
   * Score a single log entry.
   */
  scoreSeverity(doc) {
    const text = doc.rawText || '';
    const level = doc.metadata?.log_level || 'INFO';

    // Base score from log level
    let score = this.levelWeights[level] ?? 1;

    // Keyword boost accumulation
    for (const { pattern, boost } of this.keywordBoosts) {
      if (pattern.test(text)) {
        score += boost;
      }
    }

    return score;
  }

  /**
   * Execute a critical event analysis query.
   * @param {string} query
   * @param {object[]} documents
   * @returns {{ answer: string, data: object, operation: string }}
   */
  execute(query, documents) {
    // Extract requested N from "top 5" / "top 10"
    const nMatch = query.match(/\btop (\d+)\b/i);
    const topN = nMatch ? parseInt(nMatch[1]) : 5;

    // Score every document
    const scored = documents.map(doc => ({
      rawText: doc.rawText,
      metadata: doc.metadata,
      severityScore: this.scoreSeverity(doc),
    }));

    // Sort descending by severity
    scored.sort((a, b) => b.severityScore - a.severityScore);

    // Deduplicate near-identical entries (normalize numbers)
    const seen = new Set();
    const deduped = [];
    for (const item of scored) {
      const normalizedKey = item.rawText.substring(0, 120).toLowerCase()
        .replace(/\d+/g, 'N')
        .replace(/blk_?-?N/g, 'blk_N')
        .trim();

      if (!seen.has(normalizedKey)) {
        seen.add(normalizedKey);
        deduped.push(item);
      }
    }

    const topEvents = deduped.slice(0, topN);

    // Format response
    const list = topEvents.map((evt, i) => {
      const level = evt.metadata?.log_level || '?';
      const comp = evt.metadata?.component || '?';
      const truncated = evt.rawText.length > 150 ? evt.rawText.substring(0, 150) + '...' : evt.rawText;
      return `  ${i + 1}. [${level}] [${comp}] ${truncated}\n     Severity Score: **${evt.severityScore}**`;
    }).join('\n\n');

    return {
      answer: `**Top ${topN} Most Critical Events:**\n\n${list}`,
      data: {
        events: topEvents.map(e => ({
          text: e.rawText.substring(0, 200),
          level: e.metadata?.log_level,
          component: e.metadata?.component,
          severityScore: e.severityScore,
        })),
      },
      operation: 'criticalEventAnalysis',
    };
  }
}

export default new CriticalEventAnalysisEngine();
