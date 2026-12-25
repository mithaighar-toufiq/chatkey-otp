'use strict';

/**
 * WhatsApp sender built on Baileys (@whiskeysockets/baileys).
 *
 * Login uses the 8-digit pairing code (no QR scan):
 *   1. Set WA_PHONE_NUMBER in .env (country code + number, digits only).
 *   2. Start the server in real mode (DEMO_MODE=false).
 *   3. The console prints an 8-digit pairing code.
 *   4. On that phone: WhatsApp > Settings > Linked Devices >
 *      Link a Device > Link with phone number instead > enter the code.
 *
 * IMPORTANT: use a secondary number, never your main number.
 * Unofficial automation can get a number banned by WhatsApp.
 */

let sock = null;
let connected = false;

async function connectWhatsApp({ authDir, phoneNumber }) {
  // Loaded lazily so demo mode never needs Baileys at runtime.
  const baileys = require('@whiskeysockets/baileys');
  const makeWASocket = baileys.default;
  const { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = baileys;
  const pino = require('pino');

  const { state, saveCreds } = await useMultiFileAuthState(authDir);
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false,
    browser: ['TOUSI OTP Gateway', 'Chrome', '1.0.0'],
  });

  sock.ev.on('creds.update', saveCreds);

  // Request the 8-digit pairing code if this number is not linked yet.
  if (!sock.authState.creds.registered) {
    if (!phoneNumber) {
      throw new Error('WA_PHONE_NUMBER is not set in .env (needed for pairing-code login).');
    }
    // Small wait so the socket is ready before asking for the code.
    await new Promise((r) => setTimeout(r, 3000));
    const code = await sock.requestPairingCode(phoneNumber);
    console.log('');
    console.log('==================================================');
    console.log('  WhatsApp pairing code: ' + code);
    console.log('  On your phone: WhatsApp > Settings > Linked');
    console.log('  Devices > Link a Device > Link with phone');
    console.log('  number instead > enter this code.');
    console.log('==================================================');
    console.log('');
  }

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect } = update;
    if (connection === 'open') {
      connected = true;
      console.log('[whatsapp] Connected. Ready to send OTPs.');
    }
    if (connection === 'close') {
      connected = false;
      const statusCode = lastDisconnect && lastDisconnect.error
        ? lastDisconnect.error.output && lastDisconnect.error.output.statusCode
        : null;
      if (statusCode === DisconnectReason.loggedOut) {
        console.log('[whatsapp] Logged out. Delete the auth_info folder and pair again.');
      } else {
        console.log('[whatsapp] Connection closed. Reconnecting in 5 seconds...');
        setTimeout(() => {
          connectWhatsApp({ authDir, phoneNumber }).catch((err) =>
            console.error('[whatsapp] Reconnect failed:', err.message)
          );
        }, 5000);
      }
    }
  });

  return sock;
}

function isConnected() {
  return connected && sock !== null;
}

async function sendWhatsAppMessage(phone, text) {
  if (!isConnected()) throw new Error('WhatsApp is not connected yet.');
  const jid = phone.replace(/\D/g, '') + '@s.whatsapp.net';
  await sock.sendMessage(jid, { text });
}

module.exports = { connectWhatsApp, isConnected, sendWhatsAppMessage };
