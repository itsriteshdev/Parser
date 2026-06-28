import express from 'express';
import tokenizerService from '../services/tokenizer.service.js';
import extractorService from '../services/extractor.service.js';
import embeddingService from '../services/embedding.service.js';
import vectorStoreService from '../services/vectorstore.service.js';
import qaService from '../services/qa.service.js';
import queryClassifier from '../services/queryClassifier.service.js';
import analyticsEngine from '../services/analyticsEngine.service.js';

const router = express.Router();

router.post('/', async (req, res) => {
  try {
    const {
      query,
      topK = 5,
      weights = { semantic: 0.5, structure: 0.3, parameter: 0.2 },
      qaOptions = { modelOverride: 'Xenova/flan-t5-base', temperature: 0.1, maxTokens: 150 },
    } = req.body;

    if (!query || query.trim() === '') {
      return res.status(400).json({ error: 'Query string is required.' });
    }

    if (vectorStoreService.documents.length === 0) {
      return res.status(400).json({
        error: 'No documents indexed yet. Please upload a dataset first.',
      });
    }

    console.log(`\n[QUERY] "${query}"`);

    // ── Step 1: Classify query intent ────────────────────────────────────
    const classification = queryClassifier.classify(query);
    console.log(`[CLASSIFY] type=${classification.type}, confidence=${classification.confidence}`);

    // ── METADATA path ─────────────────────────────────────────────────────
    if (classification.type === 'METADATA') {
      const summary = vectorStoreService.getSummary();
      const stats = vectorStoreService.getStats();

      let answer;
      if (summary) {
        const colList = summary.columns.join(', ');
        answer = `This dataset has **${summary.totalRows} records** and **${summary.totalColumns} columns**: ${colList}.`;
      } else {
        answer = `The dataset has **${stats.totalDocuments} indexed records** from file(s): ${stats.filesIndexed.join(', ')}.`;
      }

      return res.json({
        answer,
        queryType: 'METADATA',
        queryClassification: classification,
        results: [],
        datasetSummary: summary,
      });
    }

    // ── ANALYTICS path ────────────────────────────────────────────────────
    if (classification.type === 'ANALYTICS') {
      const summary = vectorStoreService.getSummary();
      const result = analyticsEngine.execute(query, vectorStoreService.documents, summary);
      console.log(`[ANALYTICS] operation=${result.operation}`);

      return res.json({
        answer: result.answer,
        queryType: 'ANALYTICS',
        queryClassification: classification,
        analyticsData: result.data,
        analyticsOperation: result.operation,
        results: [],
        skippedLLM: true,
      });
    }

    // ── SEMANTIC / HYBRID path — Full RAG pipeline ────────────────────────

    // Check query result cache first
    const cacheKey = vectorStoreService.buildQueryCacheKey(query, topK, weights);
    const cached = vectorStoreService.getCachedQueryResult(cacheKey);
    if (cached) {
      console.log(`[CACHE HIT] Returning cached result for query.`);
      return res.json({ ...cached, fromCache: true });
    }

    // Step 2: Tokenize and analyze query structure
    const queryAnalysis = await tokenizerService.tokenizeAndAnalyze(query);

    // Step 3: Extract query parameters
    const queryParams = extractorService.extractParameters(query);

    // Step 4: Generate hybrid query embeddings
    const queryEmbeddings = await embeddingService.generateHybridEmbedding(
      query,
      queryAnalysis.signature,
      queryParams.formattedString
    );

    // Step 5: Two-stage retrieval with keyword reranking
    const searchResults = vectorStoreService.search(queryEmbeddings, topK, weights, query);
    console.log(`[RETRIEVAL] retrieved=${searchResults.length}, topScore=${searchResults[0]?.similarities?.final?.toFixed(3) ?? 'N/A'}`);

    if (searchResults.length === 0) {
      return res.json({
        answer: 'No relevant records found in the dataset for your question.',
        queryType: classification.type,
        queryClassification: classification,
        results: [],
      });
    }

    // Step 6: Generate answer via QA service (with context compression + hallucination guard)
    const qaResult = await qaService.answerQuestion(query, searchResults, qaOptions);

    const response = {
      answer: qaResult.answer,
      queryType: classification.type,
      queryClassification: classification,
      modelUsed: qaResult.modelUsed,
      relevanceScore: qaResult.relevanceScore,
      skippedLLM: qaResult.skippedLLM ?? false,
      deduplicated: qaResult.deduplicated ?? 0,
      queryAnalysis: {
        text: query,
        tokens: queryAnalysis.tokens,
        signature: queryAnalysis.signature,
        parameters: queryParams,
        embeddings: {
          semantic: queryEmbeddings.semantic.slice(0, 5),
          structure: queryEmbeddings.structure.slice(0, 5),
          parameter: queryEmbeddings.parameter.slice(0, 5),
        },
      },
      results: searchResults,
    };

    // Cache the result
    vectorStoreService.setCachedQueryResult(cacheKey, response);

    res.json(response);
  } catch (error) {
    console.error('[QUERY ERROR]', error);
    res.status(500).json({
      error: error.message || 'An error occurred during question answering.',
    });
  }
});

export default router;
