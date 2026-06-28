import { pipeline } from '@huggingface/transformers';
import vectorStoreService from './vectorstore.service.js';

/**
 * LogEmbeddingService — Upgraded
 * ────────────────────────────────
 * Upgraded to BAAI/bge-base-en-v1.5 (768 dimensions per vector component).
 * Total Hybrid Vector Dimension: 768 * 3 = 2304 dimensions.
 * Includes query instruction prefixing for state-of-the-art retrieval accuracy.
 */
class LogEmbeddingService {
  constructor() {
    this.extractor = null;
    this.loadingPromise = null;
    this.modelName = 'Xenova/bge-base-en-v1.5';
    this.QUERY_PREFIX = 'Represent this sentence for searching relevant passages: ';
  }

  async init() {
    if (this.extractor) return this.extractor;
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = (async () => {
      try {
        console.log(`Loading BGE Embedding Model: ${this.modelName}...`);
        this.extractor = await pipeline('feature-extraction', this.modelName);
        console.log(`BGE Model ${this.modelName} loaded successfully.`);
        return this.extractor;
      } catch (error) {
        console.error('Failed to load BGE Embedding Model:', error);
        // Fallback to MiniLM if memory allocation fails on small host
        if (this.modelName !== 'Xenova/all-MiniLM-L6-v2') {
          console.warn('Falling back to Xenova/all-MiniLM-L6-v2...');
          this.modelName = 'Xenova/all-MiniLM-L6-v2';
          this.QUERY_PREFIX = '';
          this.loadingPromise = null;
          return this.init();
        }
        this.loadingPromise = null;
        throw error;
      }
    })();

    return this.loadingPromise;
  }

  async getVector(text, isQuery = false) {
    await this.init();

    const cleanText = text && text.trim() ? text.trim() : 'none';
    const inputText = isQuery && this.QUERY_PREFIX ? `${this.QUERY_PREFIX}${cleanText}` : cleanText;

    // Check cache
    const cached = vectorStoreService.getCachedEmbedding(inputText);
    if (cached) return cached;

    const result = await this.extractor(inputText, {
      pooling: 'mean',
      normalize: true,
    });

    const vector = Array.from(result.data);
    vectorStoreService.setCachedEmbedding(inputText, vector);

    return vector;
  }

  normalizeVector(vector) {
    const sumSq = vector.reduce((acc, val) => acc + val * val, 0);
    const norm = Math.sqrt(sumSq);
    if (norm === 0) return vector;
    return vector.map((val) => val / norm);
  }

  async generateHybridEmbedding(rawText, signature, parameterString, isQuery = false) {
    const [semanticEmbedding, structureEmbedding, parameterEmbedding] = await Promise.all([
      this.getVector(rawText, isQuery),
      this.getVector(signature, false),
      this.getVector(parameterString, false),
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
}

export default new LogEmbeddingService();
