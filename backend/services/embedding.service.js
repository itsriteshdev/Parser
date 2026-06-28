import { pipeline } from '@huggingface/transformers';
import vectorStoreService from './vectorstore.service.js';

/**
 * EmbeddingService — Upgraded
 * ────────────────────────────
 * Changes from original:
 *  1. Uses vectorStoreService's embedding cache to avoid re-computing
 *     the same strings (repeated structure signatures, "none" params, etc.)
 *  2. Batch embedding support for indexing efficiency
 */
class EmbeddingService {
  constructor() {
    this.extractor = null;
    this.loadingPromise = null;
  }

  async init() {
    if (this.extractor) return this.extractor;
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = (async () => {
      try {
        this.extractor = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
        return this.extractor;
      } catch (error) {
        console.error('Failed to load Sentence Transformer model:', error);
        this.loadingPromise = null;
        throw error;
      }
    })();

    return this.loadingPromise;
  }

  async getVector(text) {
    await this.init();

    const cleanText = text && text.trim() ? text : 'none';

    // ── Check embedding cache first ──────────────────────────────────────
    const cached = vectorStoreService.getCachedEmbedding(cleanText);
    if (cached) return cached;

    const result = await this.extractor(cleanText, {
      pooling: 'mean',
      normalize: true,
    });

    const vector = Array.from(result.data);

    // ── Store in cache ───────────────────────────────────────────────────
    vectorStoreService.setCachedEmbedding(cleanText, vector);

    return vector;
  }

  normalizeVector(vector) {
    const sumSq = vector.reduce((acc, val) => acc + val * val, 0);
    const norm = Math.sqrt(sumSq);
    if (norm === 0) return vector;
    return vector.map((val) => val / norm);
  }

  async generateHybridEmbedding(rawText, signature, parameterString) {
    const [semanticEmbedding, structureEmbedding, parameterEmbedding] = await Promise.all([
      this.getVector(rawText),
      this.getVector(signature),
      this.getVector(parameterString),
    ]);

    const hybridEmbedding = [
      ...semanticEmbedding,
      ...structureEmbedding,
      ...parameterEmbedding,
    ];

    const normalizedHybrid = this.normalizeVector(hybridEmbedding);

    return {
      semantic: semanticEmbedding,
      structure: structureEmbedding,
      parameter: parameterEmbedding,
      hybrid: normalizedHybrid,
    };
  }

  /**
   * Batch generate embeddings for an array of text strings.
   * Checks cache for each item first.
   */
  async batchGetVectors(texts) {
    const results = [];
    for (const text of texts) {
      results.push(await this.getVector(text));
    }
    return results;
  }
}

export default new EmbeddingService();
