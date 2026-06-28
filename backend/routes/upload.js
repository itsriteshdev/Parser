import express from 'express';
import multer from 'multer';
import csvParser from 'csv-parser';
import { Readable } from 'stream';
import tokenizerService from '../services/tokenizer.service.js';
import extractorService from '../services/extractor.service.js';
import embeddingService from '../services/embedding.service.js';
import vectorStoreService from '../services/vectorstore.service.js';
import analyticsEngine from '../services/analyticsEngine.service.js';

const router = express.Router();
const upload = multer({ limits: { fileSize: 20 * 1024 * 1024 } }); // 20MB limit

const batchProcess = async (items, batchSize, fn) => {
  const results = [];
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    const batchResults = await Promise.all(batch.map((item, j) => fn(item, i + j)));
    results.push(...batchResults);
  }
  return results;
};

/** Auto-detect schema type and extract rows from various formats */
const parseFileContent = async (fileContent, filename) => {
  const rawRecords = [];
  let schema = { type: 'unknown', columns: [] };

  // ── CSV ────────────────────────────────────────────────────────────────
  if (filename.endsWith('.csv')) {
    const stream = Readable.from(fileContent);
    await new Promise((resolve, reject) => {
      stream
        .pipe(csvParser())
        .on('data', (row) => {
          if (Object.keys(row).length > 0) rawRecords.push(row);
        })
        .on('end', resolve)
        .on('error', reject);
    });
    schema = { type: 'csv', columns: rawRecords.length > 0 ? Object.keys(rawRecords[0]) : [] };
    return { rawRecords, schema };
  }

  // ── JSON ───────────────────────────────────────────────────────────────
  if (filename.endsWith('.json')) {
    const parsed = JSON.parse(fileContent);
    const items = Array.isArray(parsed) ? parsed : (parsed.data || parsed.records || parsed.rows || [parsed]);
    items.forEach((item) => {
      if (item && typeof item === 'object') rawRecords.push(item);
    });
    schema = { type: 'json', columns: rawRecords.length > 0 ? Object.keys(rawRecords[0]) : [] };
    return { rawRecords, schema };
  }

  // ── TXT / LOG ─────────────────────────────────────────────────────────
  if (filename.endsWith('.txt') || filename.endsWith('.log')) {
    const lines = fileContent.split(/\r?\n/);
    lines.forEach((line, index) => {
      const trimmed = line.trim();
      if (trimmed) rawRecords.push({ lineNum: index + 1, content: trimmed });
    });
    schema = { type: 'txt', columns: ['lineNum', 'content'] };
    return { rawRecords, schema };
  }

  return { rawRecords, schema };
};

/** Convert a record to a semantic-quality text representation */
const recordToText = (record, schema) => {
  if (schema.type === 'txt') {
    return record.content;
  }
  // For CSV/JSON: structured "key: val | key: val" format
  return Object.entries(record)
    .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
    .map(([k, v]) => `${k}: ${v}`)
    .join(' | ');
};

router.post('/', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded.' });
    }

    const filename = req.file.originalname;
    const supported = ['.csv', '.txt', '.json', '.log'];
    const ext = supported.find((e) => filename.toLowerCase().endsWith(e));

    if (!ext) {
      return res.status(400).json({
        error: `Unsupported file type. Supported formats: ${supported.join(', ')}`,
      });
    }

    const fileContent = req.file.buffer.toString('utf-8');

    let rawRecords, schema;
    try {
      const parsed = await parseFileContent(fileContent, filename.toLowerCase());
      rawRecords = parsed.rawRecords;
      schema = parsed.schema;
    } catch (parseErr) {
      return res.status(400).json({ error: `Failed to parse file: ${parseErr.message}` });
    }

    if (rawRecords.length === 0) {
      return res.status(400).json({ error: 'The uploaded file is empty or has no readable records.' });
    }

    // Increase max records to 500
    const maxDocsToIndex = 500;
    const recordsToProcess = rawRecords.slice(0, maxDocsToIndex);

    // Preview for frontend (top 10 rows)
    const previewData = rawRecords.slice(0, 10).map((row, i) => {
      if (schema.type === 'txt') return { Line: i + 1, Content: row.content };
      return row;
    });

    console.log(`\n[UPLOAD] file=${filename}, schema=${schema.type}, rows=${rawRecords.length}, indexing=${recordsToProcess.length}`);

    // Initialize ML models in parallel
    await Promise.all([tokenizerService.init(), embeddingService.init()]);

    let indexedCount = 0;

    await batchProcess(recordsToProcess, 10, async (record, index) => {
      const rawText = recordToText(record, schema);
      if (!rawText.trim()) return;

      const [{ tokens, signature }, parameters] = await Promise.all([
        tokenizerService.tokenizeAndAnalyze(rawText),
        Promise.resolve(extractorService.extractParameters(rawText)),
      ]);

      const embeddings = await embeddingService.generateHybridEmbedding(
        rawText,
        signature,
        parameters.formattedString
      );

      vectorStoreService.addDocument({
        id: `${filename}_row_${index + 1}_${Date.now()}`,
        rawText,
        originalRecord: record,
        tokens,
        signature,
        parameters,
        embeddings,
        sourceFile: filename,
        schema: schema.type,
        timestamp: new Date().toISOString(),
      });

      indexedCount++;
    });

    // Build and cache dataset summary (used by analytics engine + metadata queries)
    const summary = analyticsEngine.buildSummary(vectorStoreService.documents);
    vectorStoreService.setSummary(summary);

    // Persist store and summary
    await vectorStoreService.save();

    res.json({
      message: `Indexed ${indexedCount} records from "${filename}".`,
      filename,
      schema: schema.type,
      detectedColumns: schema.columns,
      totalLines: rawRecords.length,
      indexedCount,
      preview: previewData,
      datasetSummary: summary ? {
        totalColumns: summary.totalColumns,
        columns: summary.columns,
      } : null,
    });
  } catch (error) {
    console.error('[UPLOAD ERROR]', error);
    res.status(500).json({ error: error.message || 'An error occurred during file upload.' });
  }
});

export default router;
