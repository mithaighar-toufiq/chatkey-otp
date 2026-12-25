'use strict';

/**
 * Smoke test: starts the server in demo mode on a test port,
 * sends an OTP, reads it from the server console output,
 * verifies it, and also checks a wrong code is rejected.
 * Run: npm test
 */

const { spawn } = require('child_process');
const path = require('path');

const PORT = 3107;
const BASE = `http://localhost:${PORT}`;
const HEADERS = { 'Content-Type': 'application/json', 'x-api-key': 'demo-secret-key' };

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const server = spawn('node', [path.join(__dirname, '..', 'src', 'server.js')], {
    env: { ...process.env, PORT: String(PORT), DEMO_MODE: 'true' },
  });

  let consoleOutput = '';
  server.stdout.on('data', (d) => { consoleOutput += d.toString(); });
  server.stderr.on('data', (d) => { consoleOutput += d.toString(); });

  let failed = false;
  try {
    // Wait for the server to come up.
    for (let i = 0; i < 50; i += 1) {
      try {
        const r = await fetch(`${BASE}/health`);
        if (r.ok) break;
      } catch (_) { /* not up yet */ }
      await sleep(200);
    }

    const health = await (await fetch(`${BASE}/health`)).json();
    console.log('HEALTH:', JSON.stringify(health));

    // 1) Send OTP
    const sendRes = await fetch(`${BASE}/api/otp/send`, {
      method: 'POST',
      headers: HEADERS,
      body: JSON.stringify({ phone: '919876543210', app: 'demo' }),
    });
    const sendBody = await sendRes.json();
    console.log('SEND:', sendRes.status, JSON.stringify(sendBody));
    if (!sendBody.ok) throw new Error('Send failed');

    await sleep(300);
    const match = consoleOutput.match(/OTP for 919876543210 \(app: demo\) is: (\d{6})/);
    if (!match) throw new Error('OTP not found in server console output');
    const code = match[1];
    console.log('OTP FROM CONSOLE:', code);

    // 2) Wrong code must be rejected
    const wrongRes = await fetch(`${BASE}/api/otp/verify`, {
      method: 'POST',
      headers: HEADERS,
      body: JSON.stringify({ phone: '919876543210', code: '000000', app: 'demo' }),
    });
    const wrongBody = await wrongRes.json();
    console.log('VERIFY WRONG:', wrongRes.status, JSON.stringify(wrongBody));
    if (wrongBody.ok) throw new Error('Wrong OTP was accepted');

    // 3) Correct code must pass
    const verifyRes = await fetch(`${BASE}/api/otp/verify`, {
      method: 'POST',
      headers: HEADERS,
      body: JSON.stringify({ phone: '919876543210', code, app: 'demo' }),
    });
    const verifyBody = await verifyRes.json();
    console.log('VERIFY CORRECT:', verifyRes.status, JSON.stringify(verifyBody));
    if (!verifyBody.ok) throw new Error('Correct OTP was rejected');

    // 4) No API key must be rejected
    const noKeyRes = await fetch(`${BASE}/api/otp/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '919876543210', app: 'demo' }),
    });
    console.log('NO API KEY:', noKeyRes.status, JSON.stringify(await noKeyRes.json()));
    if (noKeyRes.status !== 401) throw new Error('Missing API key was not rejected');

    console.log('SMOKE TEST PASSED');
  } catch (err) {
    failed = true;
    console.error('SMOKE TEST FAILED:', err.message);
  } finally {
    server.kill();
  }
  process.exit(failed ? 1 : 0);
}

main();
