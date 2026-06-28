import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import jobQueueService from '../services/jobQueue.service.js';
import fileProcessorService from '../services/fileProcessor.service.js';
import vectorStoreService from '../services/vectorstore.service.js';

const router = express.Router();

// Configure disk storage for non-blocking stream processing
const storageDir = path.join(process.cwd(), 'storage', 'uploads');
if (!fs.existsSync(storageDir)) {
  fs.mkdirSync(storageDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, storageDir),
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${uniqueSuffix}-${file.originalname}`);
  },
});

const upload = multer({ storage, limits: { fileSize: 100 * 1024 * 1024 } }); // 100MB limit

/** POST /api/upload — Immediate Async Upload Endpoint (< 200ms) */
router.post('/', upload.single('file'), async (req, res) => {
  const startTime = Date.now();

  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded.' });
    }

    const filepath = req.file.path;
    const filename = req.file.originalname;
    const fileSize = req.file.size;

    // ── 1. Check MD5 Hash Cache to skip duplicate work ──────────────────────
    const md5Hash = await fileProcessorService.calculateMD5(filepath);
    const cachedJob = jobQueueService.checkHashCache(md5Hash);

    if (cachedJob) {
      // Clean up newly uploaded duplicate file
      fs.unlink(filepath, () => {});
      const latency = Date.now() - startTime;

      return res.json({
        message: 'Dataset already indexed (MD5 Hash Cache Match).',
        jobId: cachedJob.id,
        status: 'Ready',
        progress: 100,
        filename: cachedJob.filename,
        indexedCount: cachedJob.indexedCount,
        latencyMs: latency,
        fromCache: true,
      });
    }

    // ── 2. Create Job & Enqueue Background Worker ────────────────────────────
    const job = jobQueueService.createJob(filename, filepath, fileSize);
    jobQueueService.setHashCache(md5Hash, job.id);

    // Push task to background queue
    jobQueueService.enqueue(job.id, async (jId) => {
      await fileProcessorService.processJob(jId);
    });

    const latency = Date.now() - startTime;
    console.log(`[ASYNC UPLOAD SUCCESS] file=${filename}, jobId=${job.id}, latency=${latency}ms`);

    // ── 3. Return Instant Response ─────────────────────────────────────────
    res.json({
      message: 'File uploaded successfully. Background processing started.',
      jobId: job.id,
      status: 'Uploaded',
      progress: 0,
      filename,
      fileSize,
      latencyMs: latency,
    });
  } catch (error) {
    console.error('[UPLOAD ERROR]', error);
    res.status(500).json({ error: error.message || 'An error occurred during upload.' });
  }
});

/** GET /api/upload/status/:jobId — Job Progress Tracking Endpoint */
router.get('/status/:jobId', (req, res) => {
  const { jobId } = req.params;
  const job = jobQueueService.getJob(jobId);

  if (!job) {
    return res.status(404).json({ error: 'Processing job not found.' });
  }

  const summary = vectorStoreService.getSummary();

  res.json({
    jobId: job.id,
    filename: job.filename,
    status: job.status, // 'Uploaded' | 'Processing' | 'Indexed' | 'Ready' | 'Failed'
    progress: job.progress,
    indexedCount: job.indexedCount,
    totalLines: job.totalLines,
    error: job.error,
    datasetSummary: summary ? { totalColumns: summary.totalColumns, columns: summary.columns } : null,
  });
});

export default router;
