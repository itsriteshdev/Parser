import { pipeline } from '@huggingface/transformers';

/**
 * CrossEncoderRerankerService
 * ---------------------------
 * Uses cross-encoder scoring to rerank Bi-Encoder Top-20 candidates down to Top-5.
 * Compatible with RTX 2050 4GB GPU & WASM CPU.
 */
class CrossEncoderRerankerService {
  constructor() {
    this.classifier = null;
    this.loadingPromise = null;
    // Lightweight, high-accuracy MS-MARCO reranker model
    this.modelName = 'Xenova/ms-marco-MiniLM-L-6-v2';
  }

  async init() {
    if (this.classifier) return this.classifier;
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = (async () => {
      try {
        console.log(`Loading Cross-Encoder Reranker: ${this.modelName}...`);
        this.classifier = await pipeline('text-classification', this.modelName);
        console.log(`Cross-Encoder ${this.modelName} loaded.`);
        return this.classifier;
      } catch (error) {
        console.error('Failed to load Cross-Encoder Reranker model:', error);
        this.loadingPromise = null;
        throw error;
      }
    })();

    return this.loadingPromise;
  }

  /**
   * Rerank candidates by passing query-log pairs through the Cross-Encoder.
   * @param {string} query 
   * @param {Array} candidateDocs 
   * @param {number} topK 
   */
  async rerank(query, candidateDocs, topK = 5) {
    if (!candidateDocs || candidateDocs.length === 0) return [];
    if (candidateDocs.length === 1) return candidateDocs;

    try {
      await this.init();

      // Batch process query-doc pairs
      const scoredResults = await Promise.all(
        candidateDocs.map(async (item) => {
          const textPair = `${query} [SEP] ${item.rawText}`;
          const output = await this.classifier(textPair);
          
          // Extract score (label is usually LABEL_0 or logit score)
          const rawScore = output[0]?.score ?? 0;
          return {
            ...item,
            similarities: {
              ...item.similarities,
              crossEncoderScore: rawScore,
              finalRankScore: (item.similarities?.weighted ?? 0) * 0.4 + rawScore * 0.6,
            },
          };
        })
      );

      // Sort by Cross-Encoder score descending
      scoredResults.sort((a, b) => b.similarities.finalRankScore - a.similarities.finalRankScore);

      return scoredResults.slice(0, topK);
    } catch (err) {
      console.error('Cross-Encoder Reranking failed, returning original Bi-Encoder order:', err);
      return candidateDocs.slice(0, topK);
    }
  }
}

export default new CrossEncoderRerankerService();
