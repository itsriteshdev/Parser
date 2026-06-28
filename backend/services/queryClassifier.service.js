/**
 * QueryClassifierService
 * ---------------------
 * Classifies every incoming query into one of four intent types:
 *   ANALYTICS  — Count, aggregate, group-by, statistics
 *   METADATA   — Dataset description, schema, columns
 *   SEMANTIC   — Find similar, explain, describe a specific row
 *   HYBRID     — Entity + semantic (default for mixed intent)
 *
 * No model download required. Pure rule-based, instant classification.
 */

class QueryClassifierService {
  constructor() {
    // Ordered by priority — analytics & metadata checked first to avoid
    // routing to expensive RAG when a direct computation would suffice
    this.rules = [
      {
        type: 'ANALYTICS',
        patterns: [
          /\bhow many\b/i,
          /\bcount\b/i,
          /\btotal\b/i,
          /\bsum\b/i,
          /\baverage\b/i,
          /\bavg\b/i,
          /\bmax(imum)?\b/i,
          /\bmin(imum)?\b/i,
          /\bhighest\b/i,
          /\blowest\b/i,
          /\bmost frequent\b/i,
          /\bleast frequent\b/i,
          /\bmost common\b/i,
          /\bmost\b.*\bnumber\b/i,
          /\bdistribution\b/i,
          /\bfrequency\b/i,
          /\bpercentage\b/i,
          /\bgroup by\b/i,
          /\bper \w+\b/i,
          /\bbreakdown\b/i,
          /\bstatistic(s)?\b/i,
          /\brank(ing)?\b/i,
          /\btop \d+\b/i,
          /\bmore than \d+\b/i,
          /\bless than \d+\b/i,
          /\bgreater than\b/i,
          /\bhow often\b/i,
          /\boccurrence\b/i,
        ],
      },
      {
        type: 'METADATA',
        patterns: [
          /\bwhat (are the )?columns?\b/i,
          /\bwhat fields?\b/i,
          /\bschema\b/i,
          /\bdata(set)? (structure|description|overview|summary|type)\b/i,
          /\bdescribe (the )?(dataset|data|file|table)\b/i,
          /\bwhat (is in|does) (this|the) (dataset|file|data)\b/i,
          /\bcolumn names?\b/i,
          /\bheader(s)?\b/i,
          /\bavailable fields?\b/i,
          /\bwhat information\b/i,
          /\bhow (is the data|is this file|many columns)\b/i,
          /\bdata types?\b/i,
        ],
      },
      {
        type: 'SEMANTIC',
        patterns: [
          /\bfind similar\b/i,
          /\bexplain\b/i,
          /\bdescribe (this|a|the) (row|record|entry|line)\b/i,
          /\bshow related\b/i,
          /\bwhat does .* mean\b/i,
          /\bmeaning of\b/i,
          /\brelated records?\b/i,
          /\bsimilar (record|row|entry|log)\b/i,
          /\blike this\b/i,
        ],
      },
    ];
  }

  /**
   * Classify a query string into one of four intent types.
   * @param {string} query
   * @returns {{ type: string, confidence: string, matchedPatterns: string[] }}
   */
  classify(query) {
    if (!query || query.trim() === '') {
      return { type: 'HYBRID', confidence: 'low', matchedPatterns: [] };
    }

    for (const rule of this.rules) {
      const matched = rule.patterns.filter((pattern) => pattern.test(query));
      if (matched.length > 0) {
        return {
          type: rule.type,
          confidence: matched.length >= 2 ? 'high' : 'medium',
          matchedPatterns: matched.map((p) => p.source),
        };
      }
    }

    // Default: treat as hybrid semantic+entity query
    return { type: 'HYBRID', confidence: 'medium', matchedPatterns: [] };
  }

  /**
   * Extract the primary subject of an analytics query (e.g. field name).
   * Used by the analytics engine to determine which column to operate on.
   * @param {string} query
   * @returns {string|null}
   */
  extractAnalyticsTarget(query) {
    // Try to extract the subject after keywords
    const patterns = [
      /count (?:of )?(\w[\w\s]*)/i,
      /total (\w[\w\s]*)/i,
      /average (\w[\w\s]*)/i,
      /sum (?:of )?(\w[\w\s]*)/i,
      /max(?:imum)? (\w[\w\s]*)/i,
      /min(?:imum)? (\w[\w\s]*)/i,
      /most frequent (\w[\w\s]*)/i,
      /highest (\w[\w\s]*)/i,
      /lowest (\w[\w\s]*)/i,
      /distribution of (\w[\w\s]*)/i,
      /group by (\w[\w\s]*)/i,
      /(\w[\w\s]*) per \w+/i,
    ];

    for (const pattern of patterns) {
      const match = query.match(pattern);
      if (match && match[1]) {
        return match[1].trim().toLowerCase();
      }
    }
    return null;
  }
}

export default new QueryClassifierService();
