import express from 'express';
import tokenizerService from '../services/tokenizer.service.js';
import extractorService from '../services/extractor.service.js';
import embeddingService from '../services/embedding.service.js';
import vectorStoreService from '../services/vectorstore.service.js';
import qaService from '../services/qa.service.js';
import queryClassifier from '../services/queryClassifier.service.js';
import queryEntityExtractor from '../services/queryEntityExtractor.service.js';
import rerankerService from '../services/reranker.service.js';
import aggregationEngine from '../services/aggregationEngine.service.js';
import criticalEventEngine from '../services/criticalEventEngine.service.js';
import trendAnalysisEngine from '../services/trendAnalysisEngine.service.js';
import timelineEngine from '../services/timelineEngine.service.js';
import summarizationEngine from '../services/summarizationEngine.service.js';

const router = express.Router();

router.post('/', async (req, res) => {
  const startTime = Date.now();

  try {
    const {
      query,
      topK = 5,
      weights = { semantic: 0.5, structure: 0.3, parameter: 0.2 },
      qaOptions = { modelOverride: 'Xenova/flan-t5-base', temperature: 0.1, maxTokens: 250 },
    } = req.body;

    if (!query || query.trim() === '') {
      return res.status(400).json({ error: 'Query string is required.' });
    }

    if (vectorStoreService.documents.length === 0) {
      return res.status(400).json({ error: 'No documents indexed. Please upload a log dataset first.' });
    }

    // ── 1. CLASSIFY INTENT ────────────────────────────────────────────────────
    const classification = queryClassifier.classify(query);
    const { filters } = queryEntityExtractor.extractFilters(query);
    const queryParams = extractorService.extractParameters(query);

    console.log(`\n[QUERY] "${query}"`);
    console.log(`[INTENT] ${classification.type} (${classification.confidence})`);

    const buildResponse = (extra) => ({
      queryType: classification.type,
      queryClassification: classification,
      appliedFilters: filters,
      latencyMs: Date.now() - startTime,
      ...extra,
    });

    // ── 2. ENGINE ROUTING ─────────────────────────────────────────────────────

    // ▸ COUNT
    if (classification.type === 'COUNT') {
      const result = aggregationEngine.execute(query, vectorStoreService.documents, filters);
      return res.json(buildResponse({
        answer: result.answer, analyticsData: result.data,
        analyticsOperation: result.operation, skippedLLM: true,
      }));
    }

    // ▸ AGGREGATION / COMPARISON / STATISTICS
    if (['AGGREGATION', 'COMPARISON', 'STATISTICS'].includes(classification.type)) {
      const result = aggregationEngine.execute(query, vectorStoreService.documents, filters);
      return res.json(buildResponse({
        answer: result.answer, analyticsData: result.data,
        analyticsOperation: result.operation, skippedLLM: true,
      }));
    }

    // ▸ CRITICAL_EVENT_ANALYSIS
    if (classification.type === 'CRITICAL_EVENT_ANALYSIS') {
      const result = criticalEventEngine.execute(query, vectorStoreService.documents);
      return res.json(buildResponse({
        answer: result.answer, analyticsData: result.data,
        analyticsOperation: result.operation, skippedLLM: true,
      }));
    }

    // ▸ TREND_ANALYSIS
    if (classification.type === 'TREND_ANALYSIS') {
      const result = trendAnalysisEngine.execute(query, vectorStoreService.documents);
      return res.json(buildResponse({
        answer: result.answer, analyticsData: result.data,
        analyticsOperation: result.operation, skippedLLM: true,
      }));
    }

    // ▸ TIMELINE
    if (classification.type === 'TIMELINE') {
      const result = timelineEngine.execute(query, vectorStoreService.documents);
      return res.json(buildResponse({
        answer: result.answer, analyticsData: result.data,
        analyticsOperation: result.operation, skippedLLM: true,
      }));
    }

    // ▸ METADATA_SEARCH
    if (classification.type === 'METADATA_SEARCH') {
      const summary = vectorStoreService.getSummary();
      const stats = vectorStoreService.getStats();
      const answer = summary
        ? `Dataset contains **${summary.totalRows} log records** across **${summary.totalColumns} fields**: ${summary.columns.join(', ')}.`
        : `Log storage contains **${stats.totalDocuments} records**.`;
      return res.json(buildResponse({ answer, results: [], skippedLLM: true }));
    }

    // ── 3. TWO-STAGE HYBRID RETRIEVAL PIPELINE ────────────────────────────────
    //    (Handles: LOG_SEARCH, SUMMARY, ROOT_CAUSE, HYBRID)

    const queryAnalysis = await tokenizerService.tokenizeAndAnalyze(query);
    const queryEmbeddings = await embeddingService.generateHybridEmbedding(
      query, queryAnalysis.signature, queryParams.formattedString, true
    );

    // Stage 1: Bi-Encoder + Metadata Pre-Filter + BM25 → Top 20
    const stage1 = vectorStoreService.search(queryEmbeddings, 20, weights, query, filters);

    if (stage1.length === 0) {
      return res.json(buildResponse({ answer: 'Information not found in the dataset.', results: [] }));
    }

    // Stage 2: Cross-Encoder Reranking → Top K
    const reranked = await rerankerService.rerank(query, stage1, topK);

    // ▸ LOG_SEARCH (LLM bypass — return raw logs)
    if (classification.type === 'LOG_SEARCH') {
      const logStream = reranked.map((r, i) => {
        const lvl = r.metadata?.log_level || '?';
        const comp = r.metadata?.component || '';
        return `  ${i + 1}. [${lvl}]${comp ? ` [${comp}]` : ''} ${r.rawText}`;
      }).join('\n');
      return res.json(buildResponse({
        answer: `Found **${reranked.length}** matching log entries:\n\n${logStream}`,
        results: reranked, skippedLLM: true,
      }));
    }

    // ▸ SUMMARY
    if (classification.type === 'SUMMARY') {
      const result = await summarizationEngine.execute(query, reranked, qaOptions);
      return res.json(buildResponse({
        answer: result.answer, results: reranked, skippedLLM: false,
      }));
    }

    // ▸ ROOT_CAUSE / HYBRID — Full LLM QA
    const qaResult = await qaService.answerQuestion(query, reranked, qaOptions);
    return res.json(buildResponse({
      answer: qaResult.answer, modelUsed: qaResult.modelUsed,
      results: reranked, skippedLLM: false,
      queryAnalysis: {
        text: query, tokens: queryAnalysis.tokens,
        signature: queryAnalysis.signature, parameters: queryParams,
      },
    }));

  } catch (error) {
    console.error('[QUERY ERROR]', error);
    res.status(500).json({ error: error.message || 'Multi-engine query processing error.' });
  }
});

export default router;
