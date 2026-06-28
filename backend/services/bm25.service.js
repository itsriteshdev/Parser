/**
 * BM25Service
 * -----------
 * Native JavaScript BM25 (Best Matching 25) implementation for exact lexical matching.
 * Crucial for log analytics to match exact identifiers (Block IDs, IPs, thread names, log levels).
 */
class BM25Service {
  constructor(k1 = 1.5, b = 0.75) {
    this.k1 = k1;
    this.b = b;
    this.docCount = 0;
    this.avgDocLength = 0;
    this.docLengths = new Map(); // docId -> length
    this.invertedIndex = new Map(); // term -> Map(docId -> termFrequency)
  }

  clear() {
    this.docCount = 0;
    this.avgDocLength = 0;
    this.docLengths.clear();
    this.invertedIndex.clear();
  }

  tokenize(text) {
    if (!text) return [];
    // Tokenize preserving alphanumeric identifiers, block IDs, underscores, dots, and hyphens
    return text
      .toLowerCase()
      .split(/[^a-zA-Z0-9_\.\-\$]+/)
      .filter((t) => t.length > 1);
  }

  addDocument(docId, text) {
    const tokens = this.tokenize(text);
    const docLength = tokens.length;
    this.docLengths.set(docId, docLength);

    const termFreqs = new Map();
    for (const token of tokens) {
      termFreqs.set(token, (termFreqs.get(token) || 0) + 1);
    }

    for (const [term, freq] of termFreqs.entries()) {
      if (!this.invertedIndex.has(term)) {
        this.invertedIndex.set(term, new Map());
      }
      this.invertedIndex.get(term).set(docId, freq);
    }

    this.docCount++;
    // Recalculate average document length
    let totalLen = 0;
    for (const len of this.docLengths.values()) totalLen += len;
    this.avgDocLength = totalLen / this.docCount;
  }

  search(queryText, topK = 50) {
    const queryTokens = this.tokenize(queryText);
    if (queryTokens.length === 0 || this.docCount === 0) return new Map();

    const scores = new Map(); // docId -> BM25 score

    for (const term of queryTokens) {
      const postingList = this.invertedIndex.get(term);
      if (!postingList) continue;

      const df = postingList.size; // Document frequency
      // IDF calculation with smoothing
      const idf = Math.log((this.docCount - df + 0.5) / (df + 0.5) + 1);

      for (const [docId, tf] of postingList.entries()) {
        const docLen = this.docLengths.get(docId) || this.avgDocLength;
        const numerator = tf * (this.k1 + 1);
        const denominator = tf + this.k1 * (1 - this.b + this.b * (docLen / this.avgDocLength));
        const termScore = idf * (numerator / denominator);

        scores.set(docId, (scores.get(docId) || 0) + termScore);
      }
    }

    return scores;
  }
}

export default new BM25Service();
