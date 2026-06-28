import fs from 'fs';
import readline from 'readline';
import crypto from 'crypto';
import csvParser from 'csv-parser';
import tokenizerService from './tokenizer.service.js';
import extractorService from './extractor.service.js';
import embeddingService from './embedding.service.js';
import vectorStoreService from './vectorstore.service.js';
import analyticsEngine from './analyticsEngine.service.js';
import jobQueueService from './jobQueue.service.js';

class FileProcessorService {
  /** Calculate MD5 hash of a file via streaming */
  async calculateMD5(filepath) {
    return new Promise((resolve, reject) => {
      const hash = crypto.createHash('md5');
      const stream = fs.createReadStream(filepath);
      stream.on('data', (data) => hash.update(data));
      stream.on('end', () => resolve(hash.digest('hex')));
      stream.on('error', reject);
    });
  }

  /** Background worker task to process and embed dataset in streaming batches */
  async processJob(jobId) {
    const job = jobQueueService.getJob(jobId);
    if (!job) throw new Error('Job not found');

    const filepath = job.filepath;
    const filename = job.filename;
    const isCsv = filename.toLowerCase().endsWith('.csv');

    // Initialize ML models
    await Promise.all([tokenizerService.init(), embeddingService.init()]);

    const records = [];
    let totalLines = 0;

    // ── 1. Streaming file read ──────────────────────────────────────────────
    if (isCsv) {
      await new Promise((resolve, reject) => {
        fs.createReadStream(filepath)
          .pipe(csvParser())
          .on('data', (row) => {
            totalLines++;
            records.push(row);
          })
          .on('end', resolve)
          .on('error', reject);
      });
    } else {
      const fileStream = fs.createReadStream(filepath);
      const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });

      for await (const line of rl) {
        totalLines++;
        const trimmed = line.trim();
        if (trimmed) {
          records.push({ lineNum: totalLines, content: trimmed });
        }
      }
    }

    jobQueueService.updateJob(jobId, { totalLines, status: 'Processing', progress: 15 });

    // Limit to 500 records max for safety
    const recordsToProcess = records.slice(0, 500);
    const BATCH_SIZE = 16; // Parallel batch size
    let indexedCount = 0;

    // ── 2. Parallel Batch Embedding & Indexing ───────────────────────────────
    for (let i = 0; i < recordsToProcess.length; i += BATCH_SIZE) {
      const batch = recordsToProcess.slice(i, i + BATCH_SIZE);

      await Promise.all(
        batch.map(async (record, idx) => {
          const globalIdx = i + idx;
          const rawText = isCsv
            ? Object.entries(record).map(([k, v]) => `${k}: ${v}`).join(' | ')
            : record.content;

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
            id: `${filename}_row_${globalIdx + 1}_${Date.now()}`,
            rawText,
            tokens,
            signature,
            parameters,
            embeddings,
            sourceFile: filename,
            timestamp: new Date().toISOString(),
          });

          indexedCount++;
        })
      );

      // Update incremental progress
      const currentProgress = Math.min(95, Math.round(15 + (i / recordsToProcess.length) * 80));
      jobQueueService.updateJob(jobId, { indexedCount, progress: currentProgress, status: 'Indexed' });
    }

    // ── 3. Finalize summary & vectorstore save ───────────────────────────────
    const summary = analyticsEngine.buildSummary(vectorStoreService.documents);
    vectorStoreService.setSummary(summary);
    await vectorStoreService.save();

    jobQueueService.updateJob(jobId, { indexedCount, progress: 100, status: 'Ready' });
  }
}

export default new FileProcessorService();
