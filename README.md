<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:050807,50:0a2e22,100:2dffb3&height=220&section=header&text=CHATKEY%20OTP&fontSize=52&fontColor=ffffff&animation=fadeIn&fontAlignY=38&desc=ChatKey%20OTP%20-%20free%20WhatsApp%20OTP%20gateway%2C%20send%20OTP%20from%20your%20own%20number&descAlignY=60&descSize=16" width="100%"/>

[![Typing SVG](https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=700&size=20&duration=2200&pause=600&color=2DFFB3&center=true&vCenter=true&width=760&lines=Express%20API%3A%20send%20and%20verify%206-digit%20OTPs;OTPs%20stored%20only%20as%20salted%20SHA-256%20hashes%2C%205%20minute%20expiry%2C;API%20key%20auth%20per%20app%3B%20keys%20stored%20only%20as%20SHA-256%20hashes%20in%20)](https://github.com/mithaighar-toufiq/chatkey-otp)

![Language](https://img.shields.io/badge/JavaScript-2dffb3?style=for-the-badge)
![Stars](https://img.shields.io/github/stars/mithaighar-toufiq/chatkey-otp?style=for-the-badge&color=ffd700)
![Built by](https://img.shields.io/badge/Built%20by-MITHAIGHAR%20TOUFIQ-black?style=for-the-badge)

</div>

---

ChatKey OTP - free WhatsApp OTP gateway, send OTP from your own number

## Features

| Feature | Details |
|---|---|
| **Express API** | Express API: send and verify 6-digit OTPs |
| **Feature** | OTPs stored only as salted SHA-256 hashes, 5 minute expiry, |
| **Feature** | API key auth per app; keys stored only as SHA-256 hashes in config |
| **Feature** | WhatsApp login with the 8-digit pairing code (no QR scan), |
| **Anti-ban queue** | Anti-ban queue: one message at a time, randomized 3-8 second gap |
| **Demo mode** | Demo mode: runs with no WhatsApp number at all, OTP prints in the |
| **Dashboard UI at /dashboard** | Dashboard UI at /dashboard: connection status, pairing code, |

## How It Works

```mermaid
flowchart LR
    A[User] --> B[ChatKey OTP]
    B --> C[Core Features]
    C --> D[Result]
```

---

## Project Details

# ChatKey OTP

Free, self-hosted WhatsApp OTP gateway. Stop paying for SMS OTP APIs:
this sends one-time codes through your own secondary WhatsApp number.

Built by MITHAIGHAR TOUFIQ

## Features

- Express API: send and verify 6-digit OTPs
- OTPs stored only as salted SHA-256 hashes, 5 minute expiry,
  max 5 verify attempts, one-time use
- API key auth per app; keys stored only as SHA-256 hashes in config
- WhatsApp login with the 8-digit pairing code (no QR scan),
  powered by Baileys (@whiskeysockets/baileys)
- Anti-ban queue: one message at a time, randomized 3-8 second gap
  between messages, configurable daily cap
- Demo mode: runs with no WhatsApp number at all, OTP prints in the
  console so you can test the full flow first
- Dashboard UI at `/dashboard`: connection status, pairing code,
  send/verify test forms, live log, and stats

## Warning

Use a secondary WhatsApp number, never your main number. This uses an
unofficial WhatsApp connection, so WhatsApp can ban the number if it
looks like spam. The anti-ban queue reduces the risk, it does not
remove it. Send OTPs only to users who asked for them.

## Setup

1. Install Node.js 18 or newer.
2. Install dependencies:

   ```
   npm install
   ```

3. Copy the example env file and edit it:

   ```
   cp .env.example .env
   ```

4. Try demo mode first (no WhatsApp needed):

   ```
   npm start
   ```

   Demo mode is on by default. The demo API key is `demo-secret-key`.

5. Send a test OTP:

   ```
   curl -X POST http://localhost:3000/api/otp/send \
     -H "Content-Type: application/json" \
     -H "x-api-key: demo-secret-key" \
     -d "{\"phone\":\"919876543210\",\"app\":\"demo\"}"
   ```

   The OTP appears in the server console. Verify it:

   ```
   curl -X POST http://localhost:3000/api/otp/verify \
     -H "Content-Type: application/json" \
     -H "x-api-key: demo-secret-key" \
     -d "{\"phone\":\"919876543210\",\"code\":\"123456\",\"app\":\"demo\"}"
   ```

   Or run the automatic smoke test:

   ```
   npm test
   ```

## Dashboard

Start the server (`npm start`), then open:

```
http://localhost:3000/dashboard
```

The dashboard shows:

- Connection status (demo mode, WhatsApp connected, or not connected)
- The 8-digit pairing code in real mode, so you do not need the
  server console to link your number
- Stats: OTPs sent today, messages in queue, daily cap
- Send OTP and Verify OTP test forms (API key field included;
  demo default is `demo-secret-key`)
- A live log of status changes and test results

It refreshes status automatically every 3 seconds from
`GET /api/status`, which returns `connected`, `demoMode`,
`queueLength`, `sentToday`, `dailyCap`, and `pairingCode`.

Note: the dashboard has no login of its own. Run it on your own
machine or behind your own protection; do not expose it publicly
as-is, because anyone who can open it can use the test forms with
an API key they enter.

## Real WhatsApp mode

1. In `.env` set:
   - `DEMO_MODE=false`
   - `WA_PHONE_NUMBER=` your secondary number with country code,
     digits only (example: `919876543210`)
2. Create a real API key for each app. Pick a secret, hash it:

   ```
   node -e "console.log(require('crypto').createHash('sha256').update('YOUR_SECRET_KEY').digest('hex'))"
   ```

   Put the hash in `.env`:

   ```
   API_KEYS=myapp:the_hash_you_generated
   ```

   Your app sends the plain secret in the `x-api-key` header.
   Only the hash is stored on the server.
3. Start the server:

   ```
   npm start
   ```

4. An 8-digit pairing code appears in the console and on the
   dashboard (`http://localhost:3000/dashboard`). On the phone with the
   secondary number: WhatsApp, Settings, Linked Devices, Link a
   Device, "Link with phone number instead", then enter the code.
5. Once the console says connected, OTPs go out on WhatsApp through
   the anti-ban queue.

Login session is saved in the `auth_info` folder. Keep it private and
never commit it. To unlink, delete that folder and pair again.

## API

All OTP routes need the `x-api-key` header.

### POST /api/otp/send

Body: `{ "phone": "919876543210", "app": "myapp" }`

`phone` must include the country code, digits only. `app` is optional;
it defaults to the app name tied to your API key and is used in the
message text and OTP lookup.

Response: `{ "ok": true, "message": "OTP sent on WhatsApp.", "expiresInMinutes": 5 }`

### POST /api/otp/verify

Body: `{ "phone": "919876543210", "code": "123456", "app": "myapp" }`

Response: `{ "ok": true, "message": "OTP verified." }`
Wrong, expired, or over-attempted codes return `ok: false` with a reason.

### GET /health

Returns mode, WhatsApp connection state, and queue stats
(sent today, daily cap, remaining).

### GET /api/status

Dashboard status feed. Returns `connected`, `demoMode`,
`queueLength`, `sentToday`, `dailyCap`, and `pairingCode`
(null in demo mode or once WhatsApp is linked).

### GET /dashboard

Serves the dashboard UI (`public/dashboard.html`).

## Configuration (.env)

| Variable | Default | Meaning |
| --- | --- | --- |
| PORT | 3000 | Server port |
| DEMO_MODE | true | true prints OTPs in console, false sends on WhatsApp |
| WA_PHONE_NUMBER | empty | Secondary number for pairing-code login |
| API_KEYS | demo key | appName:sha256hash pairs, comma separated |
| QUEUE_MIN_DELAY_MS | 3000 | Minimum gap between messages |
| QUEUE_MAX_DELAY_MS | 8000 | Maximum gap between messages |
| DAILY_MESSAGE_CAP | 200 | Max messages per day |
| OTP_EXPIRY_MINUTES | 5 | OTP lifetime |
| OTP_MAX_ATTEMPTS | 5 | Wrong tries before the OTP is killed |

## Project structure

```
public/dashboard.html  Dashboard UI (status, pairing code, test forms, log)
src/server.js     Express API (send, verify, health, status, dashboard)
src/whatsapp.js   Baileys connection + pairing-code login
src/queue.js      Anti-ban queue (random delay + daily cap)
src/otp-store.js  Hashed OTP storage with expiry and attempts
src/config.js     .env loading and settings
test/smoke-test.js  End-to-end demo mode test
```

## License

MIT

Built by MITHAIGHAR TOUFIQ

---

<div align="center">

### Built by MITHAIGHAR TOUFIQ

Founder, TOUSI — Agentic AI Ecosystem

[GitHub](https://github.com/mithaighar-toufiq) · [X](https://x.com/Toufiq_ts)

</div>
