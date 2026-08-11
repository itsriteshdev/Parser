import express from 'express';
import aiService from '../services/ai.service.js';
import vectorStoreService from '../services/vectorstore.service.js';

const router = express.Router();

/** POST /api/ai/train — Trigger model training */
router.post('/train', async (req, res) => {
  try {
    const config = req.body || {};
    const result = await aiService.train(config);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Failed to trigger training.' });
  }
});

/** POST /api/ai/predict — Run predictions on user-provided sequence */
router.post('/predict', async (req, res) => {
  try {
    const { sequence } = req.body;
    if (!sequence || !Array.isArray(sequence)) {
      return res.status(400).json({ error: 'Sequence must be an array of log events.' });
    }
    const result = await aiService.predict(sequence);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Prediction failed.' });
  }
});

/** POST /api/ai/evaluate — Trigger classification evaluation */
router.post('/evaluate', async (req, res) => {
  try {
    const { datasetType } = req.body;
    const result = await aiService.evaluate(datasetType);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Evaluation failed.' });
  }
});

/** GET /api/ai/model/status — Get current model training & checkpoint status */
router.get('/model/status', async (req, res) => {
  try {
    const status = await aiService.getStatus();
    res.json(status);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Failed to get status.' });
  }
});

/** POST /api/ai/predict-dataset — Batch run predictions on current vectorstore documents */
router.post('/predict-dataset', async (req, res) => {
  try {
    const { datasetType } = req.body;
    const documents = vectorStoreService.documents;
    
    if (!documents || documents.length === 0) {
      return res.status(400).json({ error: 'No documents in vector store. Please upload logs first.' });
    }

    // Group documents into sequences depending on dataset type
    const sequences = [];
    const ds = (datasetType || 'HDFS').toUpperCase();

    if (ds === 'HDFS') {
      // Group by block_id
      const groups = {};
      documents.forEach(doc => {
        const blockId = doc.metadata?.block_id || doc.parameters?.metadata?.blockId || 'unknown_block';
        if (!groups[blockId]) groups[blockId] = [];
        groups[blockId].push(doc);
      });
      Object.keys(groups).forEach(key => {
        sequences.push({
          id: key,
          logs: groups[key]
        });
      });
    } else {
      // Sliding window grouping
      const windowSize = 20;
      const step = 10;
      for (let i = 0; i < documents.length; i += step) {
        const windowLogs = documents.slice(i, i + windowSize);
        if (windowLogs.length > 0) {
          sequences.push({
            id: `window_${i}`,
            logs: windowLogs
          });
        }
      }
    }

    // Run prediction for each sequence
    const predictions = [];
    let anomalyCount = 0;

    for (const seq of sequences) {
      try {
        const res = await aiService.predict(seq.logs);
        const isAnomaly = res.prediction === 'anomaly';
        if (isAnomaly) anomalyCount++;

        predictions.push({
          sequenceId: seq.id,
          prediction: res.prediction,
          anomalyProbability: res.anomaly_probability,
          confidenceScore: res.confidence_score,
          logsCount: seq.logs.length,
          startTime: seq.logs[0]?.timestamp || new Date().toISOString(),
          endTime: seq.logs[seq.logs.length - 1]?.timestamp || new Date().toISOString(),
          // For visualization, summarize events
          events: seq.logs.map(l => ({
            id: l.id,
            rawText: l.rawText,
            timestamp: l.timestamp,
            anomaly: l.anomaly
          }))
        });
      } catch (err) {
        console.error(`Prediction failed for sequence ${seq.id}:`, err.message);
      }
    }

    // Generate graph representation of sequences for graph visualization
    // We can return a simplified Node-Link graph layout for frontend D3/recharts/canvas graph rendering.
    const graphNodes = [];
    const graphLinks = [];
    
    // Add nodes & transitions
    documents.slice(0, 50).forEach((doc, idx) => {
      graphNodes.push({
        id: doc.id,
        label: doc.rawText.substring(0, 30) + '...',
        level: doc.metadata?.log_level || 'INFO'
      });
      if (idx < Math.min(documents.length, 50) - 1) {
        graphLinks.push({
          source: doc.id,
          target: documents[idx + 1].id
        });
      }
    });

    res.json({
      totalSequences: sequences.length,
      anomaliesDetected: anomalyCount,
      anomalyRate: sequences.length ? (anomalyCount / sequences.length) : 0,
      predictions,
      visualization: {
        nodes: graphNodes,
        links: graphLinks
      }
    });

  } catch (error) {
    console.error('Batch dataset prediction failed:', error);
    res.status(500).json({ error: error.message || 'Dataset batch prediction failed.' });
  }
});

export default router;
