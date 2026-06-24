const { makePairingCode } = require('@whiskeysockets/baileys');

exports.registration = {
  async usePairingCode(sock) {
    const config = require('../config');
    const phoneNumber = config.ownerNumber.replace(/[^0-9]/g, '');
    
    if (!phoneNumber || phoneNumber.length < 10) {
      console.log('[NEXUS] No valid phone number for pairing. Waiting for QR...');
      return;
    }

    try {
      const code = await sock.requestPairingCode(phoneNumber);
      console.log(`\n╔══════════════════════════════════╗`);
      console.log(`║     NEXUS-MD PAIRING CODE       ║`);
      console.log(`╠══════════════════════════════════╣`);
      console.log(`║  ${code.match(/.{1,4}/g).join(' ')}`);
      console.log(`╚══════════════════════════════════╝\n`);
      console.log(`[NEXUS] Open WhatsApp > Linked Devices > Link a Device`);
      console.log(`[NEXUS] Enter this code to link your WhatsApp account.\n`);
    } catch (e) {
      console.log('[NEXUS] Pairing failed:', e.message);
    }
  },

  async restoreSession(sock, sessionID) {
    try {
      const fs = require('fs');
      const path = require('path');
      const sessionDir = 'session';

      if (!fs.existsSync(sessionDir)) {
        fs.mkdirSync(sessionDir, { recursive: true });
      }

      const credsPath = path.join(sessionDir, 'creds.json');
      if (sessionID && sessionID.startsWith('NexusMD:')) {
        const decoded = Buffer.from(sessionID.replace('NexusMD:', ''), 'base64').toString('utf-8');
        fs.writeFileSync(credsPath, decoded);
        console.log('[NEXUS] Session restored from session ID.');
      }
    } catch (e) {
      console.log('[NEXUS] Session restore error:', e.message);
    }
  }
};

exports.getQRCode = async (sock) => {
  return new Promise((resolve) => {
    sock.ev.on('connection.update', ({ qr }) => {
      if (qr) resolve(qr);
    });
    setTimeout(() => resolve(null), 30000);
  });
};
