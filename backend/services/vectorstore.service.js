import fs from 'fs';
import path from 'path';

/**
 * VectorStoreService — Upgraded
 * ─────────────────────────────
 * Changes from original:
 *  1. Corrected default weights: semantic=0.5, structure=0.3, parameter=0.2
 *  2. Two-stage retrieval: Top-50 broad → reranked Top-K
 *  3. Dataset summary cache (built after indexing)
 *  4. Embedding cache (in-memory Map to skip re-embedding same strings)
 *  5. getStats() now includes column summary from datasetSummary cache
 */
class VectorStoreService {
  constructor() {
    this.documents = [];
    this.dbPath = path.join(process.cwd(), 'data', 'vectorstore.json');
    this.summaryPath = path.join(process.cwd(), 'data', 'summary.json');
    this.datasetSummary = null;

    // In-memory embedding cache: text → Float32Array vector
    this.embeddingCache = new Map();

    // In-memory query result cache (LRU-lite: last 50 query results)
    this.queryCache = new Map();
    this.queryCacheMaxSize = 50;

    this.ensureDataDir();
  }

  ensureDataDir() {
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  // ─── Embedding Cache ───────────────────────────────────────────────────────

  getCachedEmbedding(text) {
    return this.embeddingCache.get(text) || null;
  }

  setCachedEmbedding(text, vector) {
    // Limit cache to 2000 entries to prevent memory bloat
    if (this.embeddingCache.size >= 2000) {
      const firstKey = this.embeddingCache.keys().next().value;
      this.embeddingCache.delete(firstKey);
    }
    this.embeddingCache.set(text, vector);
  }

  // ─── Query Result Cache ────────────────────────────────────────────────────

  getCachedQueryResult(cacheKey) {
    return this.queryCache.get(cacheKey) || null;
  }

  setCachedQueryResult(cacheKey, result) {
    if (this.queryCache.size >= this.queryCacheMaxSize) {
      const firstKey = this.queryCache.keys().next().value;
      this.queryCache.delete(firstKey);
    }
    this.queryCache.set(cacheKey, result);
  }

  buildQueryCacheKey(queryText, topK, weights) {
    return `${queryText}|${topK}|${weights.semantic}|${weights.structure}|${weights.parameter}`;
  }

  // ─── Persistence ───────────────────────────────────────────────────────────

  async load() {
    try {
      if (fs.existsSync(this.dbPath)) {
        const fileContent = fs.readFileSync(this.dbPath, 'utf-8');
        this.documents = JSON.parse(fileContent);
        console.log(`Loaded ${this.documents.length} records from vector store.`);
      } else {
        this.documents = [];
      }

      if (fs.existsSync(this.summaryPath)) {
        const summaryContent = fs.readFileSync(this.summaryPath, 'utf-8');
        this.datasetSummary = JSON.parse(summaryContent);
        console.log('Loaded dataset summary from cache.');
      }
    } catch (error) {
      console.error('Error loading vector store:', error);
      this.documents = [];
    }
  }

  async save() {
    try {
      this.ensureDataDir();
      fs.writeFileSync(this.dbPath, JSON.stringify(this.documents, null, 2), 'utf-8');
      if (this.datasetSummary) {
        fs.writeFileSync(this.summaryPath, JSON.stringify(this.datasetSummary, null, 2), 'utf-8');
      }
      console.log(`Saved ${this.documents.length} records to vector store.`);
    } catch (error) {
      console.error('Error saving vector store:', error);
      throw error;
    }
  }

  clear() {
    this.documents = [];
    this.datasetSummary = null;
    this.embeddingCache.clear();
    this.queryCache.clear();
    [this.dbPath, this.summaryPath].forEach((p) => {
      if (fs.existsSync(p)) {
        try { fs.unlinkSync(p); } catch (err) { /* ignore */ }
      }
    });
  }

  addDocument(doc) {
    this.documents.push(doc);
  }

  // ─── Similarity ────────────────────────────────────────────────────────────

  cosineSimilarity(vecA, vecB) {
    if (!vecA || !vecB || vecA.length !== vecB.length) return 0;
    let dot = 0;
    for (let i = 0; i < vecA.length; i++) dot += vecA[i] * vecB[i];
    return dot;
  }

  /**
   * Compute weighted hybrid similarity score.
   * Default weights corrected: semantic=0.5, structure=0.3, parameter=0.2
   */
  computeScore(queryEmbeddings, doc, weights) {
    const semSim = this.cosineSimilarity(queryEmbeddings.semantic, doc.embeddings.semantic);
    const strSim = this.cosineSimilarity(queryEmbeddings.structure, doc.embeddings.structure);
    const paramSim = this.cosineSimilarity(queryEmbeddings.parameter, doc.embeddings.parameter);
    const hybridSim = this.cosineSimilarity(queryEmbeddings.hybrid, doc.embeddings.hybrid);

    const totalWeight = weights.semantic + weights.structure + weights.parameter;
    const weightedSim = totalWeight > 0
      ? (weights.semantic * semSim + weights.structure * strSim + weights.parameter * paramSim) / totalWeight
      : semSim;

    return { semSim, strSim, paramSim, hybridSim, weightedSim };
  }

  /**
   * Two-stage retrieval:
   *   Stage 1 — Score all docs, take top 50 (broad recall)
   *   Stage 2 — Rerank top 50 using keyword overlap boost, return top K
   *
   * Minimum score threshold: 0.30 (below this, documents are considered irrelevant)
   */
  search(
    queryEmbeddings,
    topK = 5,
    weights = { semantic: 0.5, structure: 0.3, parameter: 0.2 },
    queryText = ''
  ) {
    const STAGE1_K = Math.min(50, this.documents.length);
    const MIN_SCORE_THRESHOLD = 0.30;

    // ── Stage 1: Broad retrieval of top 50 ──────────────────────────────────
    const stage1 = this.documents
      .map((doc) => {
        const scores = this.computeScore(queryEmbeddings, doc, weights);
        return {
          id: doc.id,
          rawText: doc.rawText,
          tokens: doc.tokens,
          signature: doc.signature,
          parameters: doc.parameters,
          sourceFile: doc.sourceFile,
          originalDoc: doc,
          similarities: {
            semantic: scores.semSim,
            structure: scores.strSim,
            parameter: scores.paramSim,
            hybrid: scores.hybridSim,
            weighted: scores.weightedSim,
          },
        };
      })
      .sort((a, b) => b.similarities.weighted - a.similarities.weighted)
      .slice(0, STAGE1_K);

    // ── Stage 2: Rerank with keyword overlap boost ───────────────────────────
    const queryWords = new Set(
      queryText.toLowerCase().split(/\W+/).filter((w) => w.length > 2)
    );

    const stage2 = stage1.map((result) => {
      let keywordBoost = 0;
      if (queryWords.size > 0 && result.rawText) {
        const docWords = new Set(
          result.rawText.toLowerCase().split(/\W+/).filter((w) => w.length > 2)
        );
        const overlap = [...queryWords].filter((w) => docWords.has(w)).length;
        keywordBoost = (overlap / queryWords.size) * 0.15; // max 15% boost
      }

      const finalScore = Math.min(1.0, result.similarities.weighted + keywordBoost);
      return {
        ...result,
        similarities: {
          ...result.similarities,
          keywordBoost,
          final: finalScore,
        },
      };
    });

    // Sort by final reranked score
    stage2.sort((a, b) => b.similarities.final - a.similarities.final);

    // Apply minimum score threshold filter
    const filtered = stage2.filter((r) => r.similarities.final >= MIN_SCORE_THRESHOLD);

    // Return top-K (from reranked & filtered results)
    const finalResults = filtered.slice(0, topK);

    // If nothing passes threshold, return top results regardless
    // (callers can inspect scores to decide if LLM should answer)
    return finalResults.length > 0 ? finalResults : stage2.slice(0, topK);
  }

  // ─── Stats & Summary ───────────────────────────────────────────────────────

  setSummary(summary) {
    this.datasetSummary = summary;
  }

  getSummary() {
    return this.datasetSummary;
  }

  getStats() {
    const totalDocs = this.documents.length;
    const tokenTypeCounts = { WORD: 0, NUMBER: 0, SYMBOL: 0 };

    this.documents.forEach((doc) => {
      if (doc.tokens && Array.isArray(doc.tokens)) {
        doc.tokens.forEach((t) => {
          if (tokenTypeCounts[t.type] !== undefined) {
            tokenTypeCounts[t.type]++;
          }
        });
      }
    });

    return {
      totalDocuments: totalDocs,
      embeddingDimensions: { semantic: 384, structure: 384, parameter: 384, hybrid: 1152 },
      tokenDistribution: tokenTypeCounts,
      filesIndexed: [...new Set(this.documents.map((d) => d.sourceFile))],
      datasetSummary: this.datasetSummary
        ? {
            totalColumns: this.datasetSummary.totalColumns,
            columns: this.datasetSummary.columns,
          }
        : null,
      cacheSizes: {
        embeddingCache: this.embeddingCache.size,
        queryCache: this.queryCache.size,
      },
    };
  }
}

export default new VectorStoreService();
