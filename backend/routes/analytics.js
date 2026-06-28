import express from 'express';
import vectorStoreService from '../services/vectorstore.service.js';

const router = express.Router();

/** GET /api/analytics — Basic statistics */
router.get('/', (req, res) => {
  try {
    const stats = vectorStoreService.getStats();
    res.json(stats);
  } catch (error) {
    console.error('Analytics Error:', error);
    res.status(500).json({ error: 'Failed to retrieve analytics.' });
  }
});

/** GET /api/analytics/summary — Full dataset summary with column stats */
router.get('/summary', (req, res) => {
  try {
    const summary = vectorStoreService.getSummary();
    if (!summary) {
      return res.json({ message: 'No dataset summary available. Please upload a dataset first.' });
    }
    res.json(summary);
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve dataset summary.' });
  }
});

/** GET /api/analytics/metrics — Performance and retrieval metrics */
router.get('/metrics', (req, res) => {
  try {
    const stats = vectorStoreService.getStats();
    res.json({
      totalDocuments: stats.totalDocuments,
      filesIndexed: stats.filesIndexed,
      embeddingCacheSize: stats.cacheSizes?.embeddingCache ?? 0,
      queryCacheSize: stats.cacheSizes?.queryCache ?? 0,
      embeddingDimensions: stats.embeddingDimensions,
      tokenDistribution: stats.tokenDistribution,
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve metrics.' });
  }
});

/** POST /api/analytics/clear — Reset vector database */
router.post('/clear', (req, res) => {
  try {
    vectorStoreService.clear();
    res.json({ message: 'Vector database cleared successfully.' });
  } catch (error) {
    console.error('Clear DB Error:', error);
    res.status(500).json({ error: 'Failed to clear vector database.' });
  }
});

export default router;
