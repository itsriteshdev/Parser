import { pipeline } from '@huggingface/transformers';

/**
 * QAService — Upgraded
 * ────────────────────
 * Changes from original:
 *  1. Context compressor — deduplicates similar rows before sending to LLM
 *  2. Dataset-aware formatter — converts key:val CSV rows into structured summaries
 *  3. Hard hallucination guard — if top score < 0.30, skip LLM entirely
 *  4. Token truncation — context capped at ~800 characters to stay in model window
 *  5. Improved prompt — clearer instruction to avoid hallucination
 */
class QAService {
  constructor() {
    this.generator = null;
    this.loadingPromise = null;
    this.modelName = 'Xenova/flan-t5-base';
    this.MIN_RELEVANCE_THRESHOLD = 0.30;
    this.MAX_CONTEXT_CHARS = 1200;
  }

  async init(modelName = 'Xenova/flan-t5-base') {
    if (this.generator && this.modelName === modelName) return this.generator;
    if (this.loadingPromise && this.modelName === modelName) return this.loadingPromise;

    this.modelName = modelName;
    this.loadingPromise = (async () => {
      try {
        console.log(`Loading QA Model: ${this.modelName}...`);
        this.generator = await pipeline('text2text-generation', this.modelName);
        console.log(`QA Model ${this.modelName} loaded.`);
        return this.generator;
      } catch (error) {
        if (modelName === 'Xenova/flan-t5-base') {
          console.warn('Falling back to flan-t5-small...');
          this.modelName = 'Xenova/flan-t5-small';
          this.loadingPromise = null;
          return this.init('Xenova/flan-t5-small');
        }
        this.loadingPromise = null;
        throw error;
      }
    })();

    return this.loadingPromise;
  }

  // ─── Context Compression ──────────────────────────────────────────────────

  /**
   * Remove duplicate or near-duplicate rows from retrieved contexts.
   * Uses Jaccard similarity on word sets.
   */
  _deduplicateContexts(contexts) {
    const seen = [];
    const deduplicated = [];

    for (const ctx of contexts) {
      const words = new Set(ctx.rawText.toLowerCase().split(/\W+/).filter((w) => w.length > 2));
      const isDuplicate = seen.some((seenWords) => {
        const intersection = [...words].filter((w) => seenWords.has(w)).length;
        const union = new Set([...words, ...seenWords]).size;
        const jaccard = union > 0 ? intersection / union : 0;
        return jaccard > 0.75; // 75% similarity = treat as duplicate
      });

      if (!isDuplicate) {
        seen.push(words);
        deduplicated.push(ctx);
      }
    }

    return deduplicated;
  }

  /**
   * Format a single document into a structured summary.
   * Converts "Key: Val | Key: Val" into a readable table format.
   */
  _formatDocumentSummary(ctx, idx) {
    const raw = ctx.rawText || '';

    // Check if it's a CSV-style row (key: val | key: val)
    if (raw.includes(' | ') && raw.includes(': ')) {
      const pairs = raw.split(' | ').map((pair) => {
        const colonIdx = pair.indexOf(': ');
        if (colonIdx !== -1) {
          const key = pair.substring(0, colonIdx).trim();
          const val = pair.substring(colonIdx + 2).trim();
          return `${key}=${val}`;
        }
        return pair.trim();
      });
      return `[Record ${idx + 1}]\n${pairs.join('\n')}`;
    }

    // Plain log line — return as-is, truncated
    return `[Record ${idx + 1}]\n${raw.substring(0, 300)}`;
  }

  /**
   * Compress and format all retrieved contexts for LLM prompt.
   * Applies deduplication, structured formatting, and length truncation.
   */
  _buildContext(contexts) {
    // Step 1: Deduplicate
    const unique = this._deduplicateContexts(contexts);

    // Step 2: Format each document as a structured summary
    const formatted = unique.map((ctx, idx) => this._formatDocumentSummary(ctx, idx));

    // Step 3: Truncate total context to stay within model token budget
    let combined = '';
    for (const block of formatted) {
      if ((combined + '\n\n' + block).length > this.MAX_CONTEXT_CHARS) break;
      combined += (combined ? '\n\n' : '') + block;
    }

    return combined;
  }

  // ─── Hallucination Guard ──────────────────────────────────────────────────

  /**
   * Check if the generated answer is grounded in the context.
   * Returns true if answer contains words that don't appear in context.
   */
  _isHallucinated(answer, contextText) {
    if (!answer || answer.trim() === '') return false;

    const answerWords = answer.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
    const contextWords = new Set(contextText.toLowerCase().split(/\W+/).filter((w) => w.length > 3));
    const questionWords = new Set(['what', 'which', 'when', 'where', 'who', 'how', 'the', 'this', 'that', 'answer', 'based', 'cannot', 'found', 'information', 'dataset', 'retrieved']);

    const ungroundedWords = answerWords.filter(
      (w) => !contextWords.has(w) && !questionWords.has(w)
    );

    // If more than 40% of answer words are not in context, flag as potentially hallucinated
    const hallucinationRatio = answerWords.length > 0 ? ungroundedWords.length / answerWords.length : 0;
    return hallucinationRatio > 0.40;
  }

  // ─── Main QA Method ───────────────────────────────────────────────────────

  async answerQuestion(question, contexts, options = {}) {
    const modelToUse = options.modelOverride || this.modelName;

    // ── Hallucination Guard: Score threshold check ───────────────────────
    const topScore = contexts[0]?.similarities?.final
      ?? contexts[0]?.similarities?.weighted
      ?? 0;

    if (topScore < this.MIN_RELEVANCE_THRESHOLD) {
      return {
        answer: 'Information not found in the dataset. The retrieved records do not appear to be relevant to your question. Try rephrasing or uploading more relevant data.',
        prompt: '',
        modelUsed: 'none (score below threshold)',
        relevanceScore: topScore,
        skippedLLM: true,
      };
    }

    await this.init(modelToUse);

    // ── Build compressed, structured context ─────────────────────────────
    const formattedContext = this._buildContext(contexts);

    const prompt = `You are a data analyst. Answer the question using ONLY the information provided in the context below. Do not make up any information. If the answer is not in the context, respond with exactly: "Information not found in the dataset."

Context:
${formattedContext}

Question: ${question}
Answer:`;

    console.log(`QA inference: model=${modelToUse}, contextLen=${formattedContext.length}, topScore=${topScore.toFixed(3)}`);

    const result = await this.generator(prompt, {
      max_new_tokens: options.maxTokens || 150,
      temperature: options.temperature !== undefined ? options.temperature : 0.1,
      do_sample: options.temperature > 0,
      top_k: 30,
    });

    let answer = result[0].generated_text.trim();

    // ── Post-generation hallucination check ──────────────────────────────
    const hallucinated = this._isHallucinated(answer, formattedContext);
    if (hallucinated) {
      console.warn('Hallucination detected, returning safe response.');
      answer = 'Information not found in the dataset. The model could not ground its answer in the provided context.';
    }

    return {
      answer,
      prompt,
      modelUsed: this.modelName,
      relevanceScore: topScore,
      skippedLLM: false,
      deduplicated: contexts.length - this._deduplicateContexts(contexts).length,
    };
  }
}

export default new QAService();
