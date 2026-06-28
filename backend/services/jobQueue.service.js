import crypto from 'crypto';
import EventEmitter from 'events';

/**
 * JobQueueService
 * ---------------
 * Manages asynchronous background processing jobs for log datasets.
 * Features:
 *   - Instant job creation with status tracking ('Uploaded', 'Processing', 'Indexed', 'Ready', 'Failed')
 *   - Progress percentage tracking (0% -> 100%)
 *   - MD5 hash caching to skip re-processing identical datasets
 *   - Event-driven background queue worker
 */
class JobQueueService extends EventEmitter {
  constructor() {
    super();
    this.jobs = new Map(); // jobId -> JobObject
    this.fileHashMap = new Map(); // md5Hash -> jobId
    this.activeWorkers = 0;
    this.maxConcurrentWorkers = 2;
    this.queue = [];

    // Worker loop listener
    this.on('process_next', () => this.processNext());
  }

  createJob(filename, filepath, fileSize) {
    const jobId = `job_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const job = {
      id: jobId,
      filename,
      filepath,
      fileSize,
      status: 'Uploaded', // 'Uploaded' | 'Processing' | 'Indexed' | 'Ready' | 'Failed'
      progress: 0,
      indexedCount: 0,
      totalLines: 0,
      error: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.jobs.set(jobId, job);
    return job;
  }

  getJob(jobId) {
    return this.jobs.get(jobId) || null;
  }

  updateJob(jobId, updates) {
    const job = this.jobs.get(jobId);
    if (job) {
      Object.assign(job, updates, { updatedAt: new Date().toISOString() });
      this.jobs.set(jobId, job);
    }
    return job;
  }

  checkHashCache(md5Hash) {
    const existingJobId = this.fileHashMap.get(md5Hash);
    if (existingJobId) {
      const existingJob = this.getJob(existingJobId);
      if (existingJob && existingJob.status === 'Ready') {
        return existingJob;
      }
    }
    return null;
  }

  setHashCache(md5Hash, jobId) {
    this.fileHashMap.set(md5Hash, jobId);
  }

  enqueue(jobId, taskFn) {
    this.queue.push({ jobId, taskFn });
    this.emit('process_next');
  }

  async processNext() {
    if (this.activeWorkers >= this.maxConcurrentWorkers || this.queue.length === 0) {
      return;
    }

    this.activeWorkers++;
    const { jobId, taskFn } = this.queue.shift();

    try {
      this.updateJob(jobId, { status: 'Processing', progress: 5 });
      await taskFn(jobId);
      this.updateJob(jobId, { status: 'Ready', progress: 100 });
    } catch (error) {
      console.error(`[JOB FAILED] ${jobId}:`, error);
      this.updateJob(jobId, { status: 'Failed', error: error.message });
    } finally {
      this.activeWorkers--;
      this.emit('process_next');
    }
  }
}

export default new JobQueueService();
