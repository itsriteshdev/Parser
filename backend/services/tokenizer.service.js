import { AutoTokenizer } from '@huggingface/transformers';

class TokenizerService {
  constructor() {
    this.tokenizer = null;
    this.loadingPromise = null;
  }

  async init() {
    if (this.tokenizer) return this.tokenizer;
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = (async () => {
      try {
        // Load the official lightweight BERT tokenizer from HuggingFace
        // Using Xenova/bert-base-uncased which is fully compatible with JS runtime
        this.tokenizer = await AutoTokenizer.from_pretrained('Xenova/bert-base-uncased');
        return this.tokenizer;
      } catch (error) {
        console.error('Failed to load BERT Tokenizer:', error);
        this.loadingPromise = null;
        throw error;
      }
    })();

    return this.loadingPromise;
  }

  classifyToken(tokenStr) {
    if (!tokenStr) return 'SYMBOL';

    // Special BERT tokens like [CLS], [SEP], [UNK], [PAD], [MASK]
    if (tokenStr.startsWith('[') && tokenStr.endsWith(']')) {
      return 'SYMBOL';
    }

    // Clean subword tokens (remove BERT prefix '##')
    const cleanToken = tokenStr.replace(/^##/, '');
    if (cleanToken.length === 0) {
      return 'SYMBOL';
    }

    // Classify as NUMBER if it is strictly digits, or represents hex/binary/decimal digits
    if (/^\d+(\.\d+)?$/.test(cleanToken) || (/^(0x)?[0-9a-fA-F]+$/.test(cleanToken) && /\d/.test(cleanToken))) {
      return 'NUMBER';
    }

    // Classify as SYMBOL if it consists only of punctuation, math symbols, brackets, etc.
    if (/^[!@#$%^&*(),.?":{}|<>_\[\]\\\/+\-=\s`~;'_]+$/.test(cleanToken)) {
      return 'SYMBOL';
    }

    // Classify as WORD if it contains letters
    if (/[a-zA-Z]/.test(cleanToken)) {
      return 'WORD';
    }

    // Fallback
    return 'SYMBOL';
  }

  async tokenizeAndAnalyze(text) {
    await this.init();

    // Perform full tokenization
    const tokens = this.tokenizer.tokenize(text);
    
    // Process each token to classify and structure
    const analyzedTokens = tokens.map((token, index) => {
      const type = this.classifyToken(token);
      return {
        index,
        token,
        type,
        cleanToken: token.replace(/^##/, '')
      };
    });

    // Generate Structure Signature
    const signature = analyzedTokens
      .map(t => t.type)
      .join(' ');

    return {
      tokens: analyzedTokens,
      signature
    };
  }
}

export default new TokenizerService();
