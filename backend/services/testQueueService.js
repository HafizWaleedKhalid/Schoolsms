// File: backend/services/testQueueService.js

const pool = require('../config/db');

class TestQueueService {
  constructor() {
    this.queue = [];
    this.jobs = new Map(); // jobId -> { id, schoolId, status, result, error, createdAt, position }
    this.dailyQuotas = new Map(); // `${schoolId}_${dateStr}` -> count
    this.isProcessing = false;
    this.DAILY_LIMIT = 10;
    this.INTERVAL_MS = 2000; // 1 request per 2 seconds (30 RPM rate limit protection)

    // Start background queue ticker
    this.startWorker();
  }

  getTodayKey(schoolId) {
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    return `${String(schoolId || 1)}_${today}`;
  }

  /**
   * Check if school has reached its daily quota limit (10 tests/day)
   */
  async checkDailyQuota(schoolId, userRole = '') {
    const todayStr = new Date().toISOString().split('T')[0];
    const targetSchoolId = schoolId || 1;
    const key = this.getTodayKey(targetSchoolId);
    const inMemoryCount = this.dailyQuotas.get(key) || 0;
    let dbCount = 0;

    try {
      // Check database generated_tests count for today using MySQL CURDATE()
      const [rows] = await pool.query(
        `SELECT COUNT(*) as count FROM generated_tests WHERE school_id = ? AND DATE(created_at) = CURDATE()`,
        [targetSchoolId]
      );
      dbCount = Number(rows[0]?.count) || 0;
    } catch (err) {
      console.error('Error checking DB quota:', err.message);
    }

    const currentCount = Math.max(dbCount, inMemoryCount);
    const isSuperAdmin = userRole === 'super_admin';
    const remaining = Math.max(0, this.DAILY_LIMIT - currentCount);

    return {
      allowed: isSuperAdmin ? true : currentCount < this.DAILY_LIMIT,
      currentCount,
      remaining,
      limit: this.DAILY_LIMIT,
      isSuperAdmin
    };
  }

  /**
   * Increment daily quota count after successful test queueing
   */
  incrementQuota(schoolId) {
    const key = this.getTodayKey(schoolId);
    const count = this.dailyQuotas.get(key) || 0;
    this.dailyQuotas.set(key, count + 1);
    console.log(`[TestQueueService] Incremented daily count for ${key} to ${count + 1}`);
  }

  /**
   * Enqueue a test generation request job
   */
  enqueueJob(schoolId, jobData, taskExecutor) {
    const jobId = 'job_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
    const targetSchoolId = schoolId || 1;
    
    const job = {
      id: jobId,
      schoolId: targetSchoolId,
      status: 'queued', // queued | processing | completed | failed
      jobData,
      taskExecutor,
      result: null,
      error: null,
      createdAt: Date.now()
    };

    this.jobs.set(jobId, job);
    this.queue.push(jobId);
    this.incrementQuota(targetSchoolId);

    const position = this.queue.indexOf(jobId) + 1;
    const estimatedSec = position * 2;

    return {
      jobId,
      status: 'queued',
      position,
      estimatedSec
    };
  }

  /**
   * Get queue status and position for a specific jobId
   */
  getJobStatus(jobId) {
    const job = this.jobs.get(jobId);
    if (!job) {
      return { status: 'not_found', error: 'Job ID not found or expired' };
    }

    if (job.status === 'queued') {
      const position = this.queue.indexOf(jobId) + 1;
      const estimatedSec = Math.max(1, position * 2);
      return {
        jobId,
        status: 'queued',
        position,
        estimatedSec
      };
    }

    return {
      jobId: job.id,
      status: job.status,
      result: job.result,
      error: job.error
    };
  }

  /**
   * Worker loop processing jobs sequentially every 2 seconds
   */
  startWorker() {
    setInterval(async () => {
      if (this.isProcessing || this.queue.length === 0) return;

      this.isProcessing = true;
      const jobId = this.queue.shift();
      const job = this.jobs.get(jobId);

      if (job && job.status === 'queued') {
        job.status = 'processing';
        console.log(`[TestQueueService] Processing job ${job.id} for school ${job.schoolId}...`);

        try {
          const result = await job.taskExecutor();
          job.status = 'completed';
          job.result = result;
          console.log(`[TestQueueService] Job ${job.id} completed successfully.`);

          // Permanently log generated test run to DB
          try {
            await pool.query(
              `INSERT INTO generated_tests (school_id, created_by, title, subject, class_name, mode, test_content) VALUES (?, ?, ?, ?, ?, ?, ?)`,
              [
                job.schoolId || 1,
                1,
                result?.title || `${job.jobData?.subject || 'AI'} Test`,
                job.jobData?.subject || 'General',
                job.jobData?.class_name || 'General',
                'auto',
                JSON.stringify(result || {})
              ]
            );
          } catch (dbErr) {
            console.error('[TestQueueService] Could not insert DB record:', dbErr.message);
          }
        } catch (err) {
          console.error(`[TestQueueService] Job ${job.id} failed:`, err.message);
          job.status = 'failed';
          job.error = err.message || 'AI Generation failed';
        }
      }

      this.isProcessing = false;
      this.cleanupOldJobs();
    }, this.INTERVAL_MS);
  }

  /**
   * Remove completed/failed jobs older than 15 minutes to prevent memory leak
   */
  cleanupOldJobs() {
    const now = Date.now();
    const MAX_AGE = 15 * 60 * 1000;
    for (const [id, job] of this.jobs.entries()) {
      if (['completed', 'failed'].includes(job.status) && (now - job.createdAt > MAX_AGE)) {
        this.jobs.delete(id);
      }
    }
  }
}

module.exports = new TestQueueService();
