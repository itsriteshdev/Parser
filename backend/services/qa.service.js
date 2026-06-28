import { pipeline } from '@huggingface/transformers';

/**
 * LogQAService — Upgraded
 * ───────────────────────
 * 1. Expanded context window (6000 characters).
 * 2. Dedicated Log Analysis prompt engineering for Hadoop & distributed systems.
 * 3. Hallucination guard and strict grounding.
 */
class LogQAService {
  constructor() {
    this.generator = null;
    this.loadingPromise = null;
    this.modelName = 'Xenova/flan-t5-base';
    this.MAX_CONTEXT_CHARS = 6000;
  }

  async init(modelName = 'Xenova/flan-t5-base') {
    if (this.generator && this.modelName === modelName) return this.generator;
    if (this.loadingPromise && this.modelName === modelName) return this.loadingPromise;

    this.modelName = modelName;
    this.loadingPromise = (async () => {
      try {
        console.log(`Loading Log QA Model: ${this.modelName}...`);
        this.generator = await pipeline('text2text-generation', this.modelName);
        console.log(`Log QA Model ${this.modelName} loaded.`);
        return this.generator;
      } catch (error) {
        if (modelName === 'Xenova/flan-t5-base') {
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

  _buildContext(contexts) {
    let combined = '';
    for (let i = 0; i < contexts.length; i++) {
      const ctx = contexts[i];
      const block = `[Log Entry ${i + 1}]\nContent: ${ctx.rawText}\nMetadata: ${ctx.parameters?.formattedString || 'N/A'}`;
      if ((combined + '\n\n' + block).length > this.MAX_CONTEXT_CHARS) break;
      combined += (combined ? '\n\n' : '') + block;
    }
    return combined;
  }

  async answerQuestion(question, contexts, options = {}) {
    if (contexts.length === 0) {
      return {
        answer: 'Information not found in the dataset.',
        prompt: '',
        modelUsed: 'none',
      };
    }

    await this.init(options.modelOverride || this.modelName);
    const formattedContext = this._buildContext(contexts);

    const prompt = `You are an expert Senior Log Analysis & Distributed Systems Engineer. Analyze the logs provided below to answer the user's technical question accurately. Base your response ONLY on the provided logs. If the answer cannot be determined from the logs, respond with: "Information not found in the dataset."

Log Records:
${formattedContext}

Technical Question: ${question}
Detailed Debugging Answer:`;

    const result = await this.generator(prompt, {
      max_new_tokens: options.maxTokens || 250,
      temperature: 0.1,
      do_sample: false,
      top_k: 30,
    });

    let answer = result[0].generated_text.trim();

    return {
      answer,
      prompt,
      modelUsed: this.modelName,
    };
  }
}

export default new LogQAService();
