'use strict';

/**
 * ChatKey OTP
 * Free self-hosted WhatsApp OTP gateway.
 * Built by MITHAIGHAR TOUFIQ
 *
 * Endpoints:
 *   GET  /dashboard       -> dashboard UI (public/dashboard.html)
 *   GET  /api/status      -> connection, queue, stats, pairing code
 *   GET  /health          -> server + queue status
 *   POST /api/otp/send    -> { phone, app }  (header: x-api-key)
 *   POST /api/otp/verify  -> { phone, code, app? } (header: x-api-key)
 *
 * Demo mode (DEMO_MODE=true, default): no WhatsApp needed.
 * The OTP is printed in this console so you can test end to end.
 */

const path = require('path');
const express = require('express');
const { config, sha256 } = require('./config');
const { OtpStore } = require('./otp-store');
const { AntiBanQueue } = require('./queue');
const whatsapp = require('./whatsapp');

const app = express();
app.use(express.json());

const otpStore = new OtpStore({
  expiryMs: config.otpExpiryMs,
  maxAttempts: config.otpMaxAttempts,
});

const queue = new AntiBanQueue({
  minDelayMs: config.queueMinDelayMs,
  maxDelayMs: config.queueMaxDelayMs,
  dailyCap: config.dailyMessageCap,
});

// ---- API key auth -------------------------------------------------------
// Caller sends the plain key in the x-api-key header. We hash it with
// SHA-256 and compare against the hashes stored in config, so plain
// keys never sit in .env or in code.
function requireApiKey(req, res, next) {
  const key = req.header('x-api-key');
  if (!key) return res.status(401).json({ ok: false, error: 'Missing x-api-key header.' });
  const appName = config.apiKeys.get(sha256(key));
  if (!appName) return res.status(401).json({ ok: false, error: 'Invalid API key.' });
  req.appName = appName;
  return next();
}

function cleanPhone(phone) {
  return String(phone || '').replace(/\D/g, '');
}

// Demo sends never enter the anti-ban queue, so count them separately
// for the dashboard "sent today" stat.
let demoSentToday = 0;

// ---- Routes -------------------------------------------------------------

app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'dashboard.html'));
});

app.get('/api/status', (req, res) => {
  const stats = queue.stats();
  res.json({
    ok: true,
    connected: config.demoMode ? false : whatsapp.isConnected(),
    demoMode: config.demoMode,
    queueLength: stats.queued,
    sentToday: stats.sentToday + demoSentToday,
    dailyCap: stats.dailyCap,
    pairingCode: config.demoMode ? null : whatsapp.getPairingCode(),
  });
});

app.get('/health', (req, res) => {
  res.json({
    ok: true,
    service: 'ChatKey OTP',
    mode: config.demoMode ? 'demo' : 'whatsapp',
    whatsappConnected: config.demoMode ? false : whatsapp.isConnected(),
    queue: queue.stats(),
  });
});

app.post('/api/otp/send', requireApiKey, async (req, res) => {
  const phone = cleanPhone(req.body && req.body.phone);
  const appName = String((req.body && req.body.app) || req.appName);
  if (phone.length < 10 || phone.length > 15) {
    return res.status(400).json({ ok: false, error: 'Phone must include country code, digits only. Example: 919876543210' });
  }

  const code = otpStore.create(appName, phone);
  const message =
    `Your ${appName} verification code is: ${code}\n` +
    `It expires in ${Math.round(config.otpExpiryMs / 60000)} minutes. Do not share it with anyone.`;

  try {
    if (config.demoMode) {
      demoSentToday += 1;
      console.log(`[demo] OTP for ${phone} (app: ${appName}) is: ${code}`);
    } else {
      // Goes through the anti-ban queue: randomized 3-8s gap, daily cap.
      await queue.enqueue(() => whatsapp.sendWhatsAppMessage(phone, message));
    }
  } catch (err) {
    return res.status(503).json({ ok: false, error: err.message });
  }

  return res.json({
    ok: true,
    message: config.demoMode
      ? 'OTP generated (demo mode: check the server console).'
      : 'OTP sent on WhatsApp.',
    expiresInMinutes: Math.round(config.otpExpiryMs / 60000),
  });
});

app.post('/api/otp/verify', requireApiKey, (req, res) => {
  const phone = cleanPhone(req.body && req.body.phone);
  const code = String((req.body && req.body.code) || '').trim();
  const appName = String((req.body && req.body.app) || req.appName);
  if (!phone || !code) {
    return res.status(400).json({ ok: false, error: 'phone and code are required.' });
  }
  const result = otpStore.verify(appName, phone, code);
  if (!result.ok) return res.status(400).json({ ok: false, error: result.reason });
  return res.json({ ok: true, message: 'OTP verified.' });
});

app.use((req, res) => res.status(404).json({ ok: false, error: 'Route not found.' }));

// ---- Start --------------------------------------------------------------

async function start() {
  if (!config.demoMode) {
    console.log('[whatsapp] Real mode: connecting to WhatsApp...');
    await whatsapp.connectWhatsApp({
      authDir: config.authDir,
      phoneNumber: config.waPhoneNumber,
    });
  } else {
    console.log('[demo] Demo mode ON. OTPs will print in this console.');
    console.log('[demo] Demo API key: demo-secret-key (header: x-api-key)');
  }
  app.listen(config.port, () => {
    console.log(`ChatKey OTP running on http://localhost:${config.port}`);
    console.log(`Dashboard: http://localhost:${config.port}/dashboard`);
    console.log('Built by MITHAIGHAR TOUFIQ');
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error('Failed to start:', err.message);
    process.exit(1);
  });
}

module.exports = { app };
