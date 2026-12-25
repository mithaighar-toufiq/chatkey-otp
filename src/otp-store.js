'use strict';

const crypto = require('crypto');
const { sha256 } = require('./config');

/**
 * In-memory OTP store.
 * Codes are stored only as SHA-256 hashes with a per-entry salt,
 * a 5 minute expiry, and a max-attempts limit.
 */
class OtpStore {
  constructor({ expiryMs, maxAttempts }) {
    this.expiryMs = expiryMs;
    this.maxAttempts = maxAttempts;
    this.entries = new Map(); // key: app:phone -> { hash, salt, expiresAt, attempts }
  }

  key(app, phone) {
    return `${app}:${phone}`;
  }

  generateCode() {
    // Cryptographically secure 6-digit code, 100000-999999.
    return String(crypto.randomInt(100000, 1000000));
  }

  create(app, phone) {
    const code = this.generateCode();
    const salt = crypto.randomBytes(16).toString('hex');
    this.entries.set(this.key(app, phone), {
      hash: sha256(salt + code),
      salt,
      expiresAt: Date.now() + this.expiryMs,
      attempts: 0,
    });
    return code;
  }

  verify(app, phone, code) {
    const k = this.key(app, phone);
    const entry = this.entries.get(k);
    if (!entry) return { ok: false, reason: 'No OTP found for this number. Request a new one.' };
    if (Date.now() > entry.expiresAt) {
      this.entries.delete(k);
      return { ok: false, reason: 'OTP expired. Request a new one.' };
    }
    entry.attempts += 1;
    if (entry.attempts > this.maxAttempts) {
      this.entries.delete(k);
      return { ok: false, reason: 'Too many wrong attempts. Request a new OTP.' };
    }
    const candidate = Buffer.from(sha256(entry.salt + String(code)));
    const expected = Buffer.from(entry.hash);
    const match = candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
    if (!match) return { ok: false, reason: 'Wrong OTP.' };
    this.entries.delete(k); // one-time use
    return { ok: true };
  }
}

module.exports = { OtpStore };
