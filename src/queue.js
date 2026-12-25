'use strict';

/**
 * Anti-ban message queue.
 *
 * WhatsApp bans numbers that blast messages too fast, so every send goes
 * through this queue:
 *  - one message at a time (never parallel)
 *  - a randomized delay between messages (default 3-8 seconds)
 *  - a configurable daily cap; sends beyond the cap are rejected
 */
class AntiBanQueue {
  constructor({ minDelayMs, maxDelayMs, dailyCap }) {
    this.minDelayMs = minDelayMs;
    this.maxDelayMs = Math.max(maxDelayMs, minDelayMs);
    this.dailyCap = dailyCap;
    this.jobs = [];
    this.processing = false;
    this.sentToday = 0;
    this.dayStamp = this.today();
  }

  today() {
    return new Date().toISOString().slice(0, 10);
  }

  resetIfNewDay() {
    const now = this.today();
    if (now !== this.dayStamp) {
      this.dayStamp = now;
      this.sentToday = 0;
    }
  }

  remainingToday() {
    this.resetIfNewDay();
    return Math.max(0, this.dailyCap - this.sentToday);
  }

  randomDelay() {
    return this.minDelayMs + Math.random() * (this.maxDelayMs - this.minDelayMs);
  }

  /**
   * Add a send job. Returns a promise that resolves when the message
   * has actually been sent, or rejects if the daily cap is reached.
   */
  enqueue(sendFn) {
    this.resetIfNewDay();
    if (this.sentToday + this.jobs.length >= this.dailyCap) {
      return Promise.reject(new Error('Daily message cap reached. Try again tomorrow.'));
    }
    return new Promise((resolve, reject) => {
      this.jobs.push({ sendFn, resolve, reject });
      this.process();
    });
  }

  async process() {
    if (this.processing) return;
    this.processing = true;
    while (this.jobs.length > 0) {
      const job = this.jobs.shift();
      try {
        const result = await job.sendFn();
        this.sentToday += 1;
        job.resolve(result);
      } catch (err) {
        job.reject(err);
      }
      if (this.jobs.length > 0) {
        await new Promise((r) => setTimeout(r, this.randomDelay()));
      }
    }
    this.processing = false;
  }

  stats() {
    return {
      queued: this.jobs.length,
      sentToday: this.sentToday,
      dailyCap: this.dailyCap,
      remainingToday: this.remainingToday(),
    };
  }
}

module.exports = { AntiBanQueue };
