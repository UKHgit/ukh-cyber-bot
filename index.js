const { makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');
const { Boom } = require('@hapi/boom');
const config = require('./config');
const { handleMessage } = require('./core/message-handler');
const { registerPlugins } = require('./plugins');
const apiServer = require('./api-server');

apiServer.startServer();

let sock;
let reconnectAttempts = 0;
const MAX_RECONNECT_ATTEMPTS = 50;

async function connectToWhatsApp() {
  const logger = pino({ level: 'silent' });
  const { state, saveCreds } = await useMultiFileAuthState('session');

  const { version, isLatest } = await fetchLatestBaileysVersion();
  console.log(`[UKH] Baileys v${version.join('.')}, latest: ${isLatest}`);

  sock = makeWASocket({
    version,
    logger,
    printQRInTerminal: false,
    auth: state,
    browser: ['UKH Cyber Bot', 'Safari', '3.0'],
    generateHighQualityLink: true,
    syncFullHistory: false,
    markOnlineOnConnect: true,
    defaultQueryTimeoutMs: 30000,
    emitOwnEvents: true,
  });

  apiServer.setStatus('connecting');

  if (!state.creds.registered) {
    if (config.sessionID) {
      try {
        const { registration } = require('./core/connection');
        await registration.restoreSession(sock, config.sessionID);
      } catch (e) {
        console.log('[UKH] Session restore failed:', e.message);
      }
    }
  }

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      console.log('[UKH] QR Code available — scan via panel');
      apiServer.setQR(qr);
      apiServer.setStatus('awaiting_scan');
    }

    if (connection === 'close') {
      const reason = new Boom(lastDisconnect?.error)?.output?.statusCode;
      console.log(`[UKH] Disconnected. Reason: ${reason || 'Unknown'}`);
      apiServer.setStatus('disconnected');

      if (reason === DisconnectReason.loggedOut) {
        console.log('[UKH] Logged out, clearing session...');
        const fs = require('fs');
        fs.rmSync('session', { recursive: true, force: true });
        process.exit(1);
      }

      if (reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
        reconnectAttempts++;
        const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 60000);
        console.log(`[UKH] Reconnecting in ${delay / 1000}s (attempt ${reconnectAttempts})...`);
        setTimeout(connectToWhatsApp, delay);
      } else {
        console.log('[UKH] Max reconnection attempts reached.');
        process.exit(1);
      }
    }

    if (connection === 'open') {
      reconnectAttempts = 0;
      apiServer.setStatus('connected');
      apiServer.setQR(null);
      console.log('[UKH] Connected successfully!');
      console.log(`[UKH] Bot: ${config.botName} | Mode: ${config.mode}`);
      
      try {
        await sendStartupNotification(sock);
      } catch (e) {}
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const msg of messages) {
      if (msg.key && msg.key.remoteJid) {
        await handleMessage(sock, msg);
      }
    }
  });

  registerPlugins(sock);

  return sock;
}

async function generatePairingCode() {
  const phoneNumber = config.ownerNumber.replace(/[^0-9]/g, '');
  if (!phoneNumber || phoneNumber.length < 10) {
    console.log('[UKH] No valid phone number for pairing.');
    return;
  }

  try {
    const code = await sock.requestPairingCode(phoneNumber);
    const formatted = code.match(/.{1,4}/g).join(' ');

    console.log(`\n╔══════════════════════════════════╗`);
    console.log(`║     UKH CYBER BOT PAIRING CODE  ║`);
    console.log(`╠══════════════════════════════════╣`);
    console.log(`║  ${formatted}`);
    console.log(`╚══════════════════════════════════╝\n`);
    console.log(`[UKH] Open WhatsApp > Linked Devices > Link a Device`);
    console.log(`[UKH] Enter this code: ${formatted}\n`);

    apiServer.setPairingCode(formatted);
    apiServer.setStatus('awaiting_pair');

    const ownerJid = config.ownerNumber.includes('@') ? config.ownerNumber : config.ownerNumber + '@s.whatsapp.net';
    try {
      await sock.sendMessage(ownerJid, {
        text: `🔗 *UKH Cyber Bot - Pairing Code*\n\nYour pairing code is: *${formatted}*\n\nOpen WhatsApp → Linked Devices → Link a Device → Enter this code.\n\n⏳ Code expires in a few minutes.`
      });
    } catch {}
  } catch (e) {
    console.log('[UKH] Pairing failed:', e.message);
  }
}

// Try pairing code after a short delay if not registered
setTimeout(async () => {
  if (sock && !sock.authState?.creds?.registered) {
    await generatePairingCode();
  }
}, 3000);

async function sendStartupNotification(sock) {
  if (config.ownerNumber) {
    const jid = config.ownerNumber.includes('@') ? config.ownerNumber : config.ownerNumber + '@s.whatsapp.net';
    await sock.sendMessage(jid, {
      text: `🤖 *${config.botName}* is now online!\n\n📅 Time: ${new Date().toLocaleString()}\n⚡ Mode: ${config.mode}\n🛡️ Anti-Delete: ${config.antiDelete ? 'ON' : 'OFF'}\n\n💻 Manage at: ${config.panelUrl}`
    });
  }
}

connectToWhatsApp().catch(err => {
  console.error('[UKH] Fatal error:', err);
  process.exit(1);
});

module.exports = { getSock: () => sock, generatePairingCode };
