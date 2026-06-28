/**
 * QueryClassifierService — 11-Intent Engine
 * ------------------------------------------
 * Classifies every query into one of 11 specialized intents:
 *
 *   1. LOG_SEARCH              — Show/fetch/filter raw log lines
 *   2. COUNT                   — Exact record counting
 *   3. AGGREGATION             — Group-by, ranking, which-X-had-most-Y
 *   4. COMPARISON              — Compare entities side by side
 *   5. TIMELINE                — Temporal before/after/between sequences
 *   6. ROOT_CAUSE              — Why did X fail / what caused Y
 *   7. SUMMARY                 — Summarize issues / overview
 *   8. CRITICAL_EVENT_ANALYSIS — Top N critical / severe / important events
 *   9. TREND_ANALYSIS          — Most common X, frequency patterns, distribution
 *  10. STATISTICS              — Average, min, max, percentage, distribution
 *  11. METADATA_SEARCH         — Columns, schema, dataset description
 *
 * Rules are ordered by specificity (most specific first) to avoid
 * broad patterns shadowing narrow ones.
 */
class QueryClassifierService {
  constructor() {
    this.rules = [
      // ── CRITICAL_EVENT_ANALYSIS (must come before AGGREGATION/COMPARISON) ─
      {
        type: 'CRITICAL_EVENT_ANALYSIS',
        patterns: [
          /\b(top \d+|most) (critical|severe|important|dangerous) (events?|issues?|errors?|failures?)\b/i,
          /\bcritical (events?|issues?|logs?|failures?)\b/i,
          /\bseverity\b/i,
          /\bmost (severe|critical|important)\b/i,
          /\bhighest severity\b/i,
          /\bsevere (errors?|failures?|events?)\b/i,
        ],
      },

      // ── TREND_ANALYSIS (must come before AGGREGATION to catch frequency queries) ─
      {
        type: 'TREND_ANALYSIS',
        patterns: [
          /\bmost common (error|warning|warn|failure|issue|log|event)\b/i,
          /\b(error|warn|failure) (distribution|trend|pattern)\b/i,
          /\btrends?\b/i,
          /\bfrequency (of|analysis)\b/i,
          /\b(failure|replication|error|warn) trends?\b/i,
          /\bcomponent .* trend\b/i,
          /\bmost (frequent|recurring)\b/i,
        ],
      },

      // ── COUNT ─────────────────────────────────────────────────────────────
      {
        type: 'COUNT',
        patterns: [
          /\bhow many\b/i,
          /\bcount (of |all )?/i,
          /\btotal (number of |logs?|records?|errors?|warns?|entries)\b/i,
        ],
      },

      // ── AGGREGATION (group-by, which-X-had-most) ──────────────────────────
      {
        type: 'AGGREGATION',
        patterns: [
          /\bwhich (component|block|node|server|process|thread) .*(most|highest|least|generated|had|has|produced)\b/i,
          /\bwhich \w+ (failed|caused|generated|had)\b/i,
          /\b(most|least) (frequent|common|failing|errored)\b/i,
          /\btop \d+\b/i,
          /\bgroup by\b/i,
          /\bfailing component\b/i,
          /\bfrequent block\b/i,
        ],
      },

      // ── LOG_SEARCH ────────────────────────────────────────────────────────
      {
        type: 'LOG_SEARCH',
        patterns: [
          /\b(show|fetch|list|display|find|get) (all |me )?(the )?(logs?|records?|entries)\b/i,
          /\blogs? (related|associated|connected) to\b/i,
          /\bshow .* (logs?|records?|entries|warnings?|errors?)\b/i,
          /\bfilter logs?\b/i,
          /\bshow .* from (DataNode|NameNode|PacketResponder)\b/i,
          /\bshow .* related\b/i,
        ],
      },

      // ── TIMELINE ──────────────────────────────────────────────────────────
      {
        type: 'TIMELINE',
        patterns: [
          /\bwhat happened (before|after|during)\b/i,
          /\b(sequence|timeline|events leading to|prior to|following)\b/i,
          /\bbetween .* and .*\b/i,
          /\blog sequence\b/i,
          /\bbefore .*(success|failure|error|timeout)\b/i,
          /\bafter .*(success|failure|error|timeout)\b/i,
        ],
      },

      // ── ROOT_CAUSE ────────────────────────────────────────────────────────
      {
        type: 'ROOT_CAUSE',
        patterns: [
          /\bwhy did\b/i,
          /\broot cause\b/i,
          /\bwhat caused\b/i,
          /\breason for (failure|error|timeout|crash)\b/i,
          /\bdiagnose\b/i,
        ],
      },

      // ── SUMMARY ───────────────────────────────────────────────────────────
      {
        type: 'SUMMARY',
        patterns: [
          /\bsummarize\b/i,
          /\bsummary (of|for)\b/i,
          /\boverview of\b/i,
          /\bkey (issues|problems|failures)\b/i,
          /\bprovide a summary\b/i,
        ],
      },

      // ── COMPARISON ────────────────────────────────────────────────────────
      {
        type: 'COMPARISON',
        patterns: [
          /\bcompare\b/i,
          /\bdifference between\b/i,
          /\b(more|less) (errors?|warns?) than\b/i,
        ],
      },

      // ── STATISTICS ────────────────────────────────────────────────────────
      {
        type: 'STATISTICS',
        patterns: [
          /\baverage\b|\bavg\b|\bmax\b|\bmin\b|\bpercentage\b/i,
          /\bdistribution\b/i,
          /\bstatistic(s)?\b/i,
        ],
      },

      // ── METADATA_SEARCH ───────────────────────────────────────────────────
      {
        type: 'METADATA_SEARCH',
        patterns: [
          /\bwhat (are the )?columns?\b/i,
          /\bschema\b|\bheaders?\b/i,
          /\bdescribe (the )?(dataset|data|file)\b/i,
        ],
      },
    ];
  }

  /**
   * Classify a query into one of 11 intents.
   * Returns { type, confidence, matchedPatterns }.
   */
  classify(query) {
    if (!query || query.trim() === '') {
      return { type: 'HYBRID', confidence: 0.20, matchedPatterns: [] };
    }

    for (const rule of this.rules) {
      const matched = rule.patterns.filter((p) => p.test(query));
      if (matched.length > 0) {
        return {
          type: rule.type,
          confidence: matched.length >= 2 ? 0.95 : 0.85,
          matchedPatterns: matched.map((p) => p.source),
        };
      }
    }

    // Fallback: HYBRID (semantic+keyword retrieval)
    return { type: 'HYBRID', confidence: 0.60, matchedPatterns: [] };
  }
}

export default new QueryClassifierService();
