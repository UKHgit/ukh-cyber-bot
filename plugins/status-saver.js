const config = require('../config');
const fs = require('fs');
const path = require('path');

let sock;

function initialize(s) {
  sock = s;
}

async function onMessage(sock, msg, type) {
  try {
    const remoteJid = msg.key.remoteJid;
    const isStatus = remoteJid === 'status@broadcast';

    if (!isStatus) return;

    const msgVal = msg.message;
    if (!msgVal) return;

    const senderId = msg.key.participant;
    const ownerJid = config.ownerNumber?.includes('@')
      ? config.ownerNumber
      : config.ownerNumber + '@s.whatsapp.net';

    const hasMedia = msgVal.imageMessage || msgVal.videoMessage || msgVal.audioMessage;

    if (hasMedia) {
      try {
        const stream = await sock.downloadMediaMessage(msg, 'buffer', {}, { logger: console });

        if (stream) {
          const mediaInfo = msgVal.imageMessage || msgVal.videoMessage || msgVal.audioMessage;
          const type = msgVal.imageMessage ? 'image' : msgVal.videoMessage ? 'video' : 'audio';

          await sock.sendMessage(ownerJid, {
            [type]: stream,
            caption: `📱 *Status Saved*\n\n👤 From: @${senderId?.split('@')[0] || 'Unknown'}\n🕐 ${new Date().toLocaleString()}`,
          });

          console.log(`[NEXUS] Status saved from ${senderId}`);
        }
      } catch (e) {
        console.log(`[NEXUS] Status save error: ${e.message}`);
      }
    } else {
      const text = msgVal.conversation || msgVal.extendedTextMessage?.text || '';
      if (text) {
        await sock.sendMessage(ownerJid, {
          text: `📱 *Status Text Saved*\n\n👤 From: @${senderId?.split('@')[0] || 'Unknown'}\n📝 ${text}\n🕐 ${new Date().toLocaleString()}`
        });
      }
    }
  } catch (e) {
    console.error('[NEXUS] Status saver error:', e.message);
  }
}

module.exports = { initialize, onMessage };
