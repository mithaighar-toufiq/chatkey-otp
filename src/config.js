'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Minimal .env loader (no extra dependency).
function loadEnv() {
  const envPath = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (process.env[key] === undefined) process.env[key] = value;
  }
}
loadEnv();

function sha256(text) {
  return crypto.createHash('sha256').update(String(text)).digest('hex');
}

// API_KEYS format: appName:sha256hash,otherApp:sha256hash
// Keys are stored only as SHA-256 hashes, never in plain text.
function parseApiKeys(raw) {
  const map = new Map(); // hash -> appName
  if (raw) {
    for (const pair of raw.split(',')) {
      const [app, hash] = pair.split(':').map((s) => (s || '').trim());
      if (app && hash) map.set(hash.toLowerCase(), app);
    }
  }
  if (map.size === 0) {
    // Demo fallback so the project runs out of the box.
    map.set(sha256('demo-secret-key'), 'demo');
  }
  return map;
}

const config = {
  port: Number(process.env.PORT || 3000),
  demoMode: String(process.env.DEMO_MODE || 'true').toLowerCase() !== 'false',
  waPhoneNumber: (process.env.WA_PHONE_NUMBER || '').replace(/\D/g, ''),
  apiKeys: parseApiKeys(process.env.API_KEYS || ''),
  queueMinDelayMs: Number(process.env.QUEUE_MIN_DELAY_MS || 3000),
  queueMaxDelayMs: Number(process.env.QUEUE_MAX_DELAY_MS || 8000),
  dailyMessageCap: Number(process.env.DAILY_MESSAGE_CAP || 200),
  otpExpiryMs: Number(process.env.OTP_EXPIRY_MINUTES || 5) * 60 * 1000,
  otpMaxAttempts: Number(process.env.OTP_MAX_ATTEMPTS || 5),
  authDir: path.join(__dirname, '..', 'auth_info'),
};

module.exports = { config, sha256 };
