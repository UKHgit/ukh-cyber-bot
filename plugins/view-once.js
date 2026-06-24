const config = require('../config');
const fs = require('fs');
const path = require('path');

let sock;
const viewOnceMedia = new Map();

function initialize(s) {
  sock = s;
}

async function onMessage(sock, msg, type) {
  try {
    const msgVal = msg.message;

    if (!msgVal) return;

    const isViewOnce = msgVal.imageMessage?.viewOnce ||
      msgVal.videoMessage?.viewOnce ||
      msgVal.audioMessage?.viewOnce;

    if (!isViewOnce) return;

    const remoteJid = msg.key.remoteJid;
    const senderId = msg.key.participant || remoteJid;
    const ownerJid = config.ownerNumber?.includes('@')
      ? config.ownerNumber
      : config.ownerNumber + '@s.whatsapp.net';

    const mediaType = msgVal.imageMessage ? 'Image' :
      msgVal.videoMessage ? 'Video' : 'Audio';

    await sock.sendMessage(ownerJid, {
      text: `👁️ *View-Once Media Captured*\n\n` +
        `📎 Type: ${mediaType}\n` +
        `👤 From: @${senderId.split('@')[0]}\n` +
        `🕐 Time: ${new Date().toLocaleString()}\n\n` +
        `_Forwarding the media..._`
    });

    try {
      const stream = await sock.downloadMediaMessage(msg, 'buffer', {}, { logger: console });
      if (stream) {
        const mediaMap = { 'imageMessage': 'image', 'videoMessage': 'video', 'audioMessage': 'audio' };
        const mediaTypeKey = Object.keys(mediaMap).find(k => msgVal[k]);
        if (mediaTypeKey) {
          const type = mediaMap[mediaTypeKey];
          await sock.sendMessage(ownerJid, {
            [type]: stream,
            caption: `👁️ View-Once ${mediaType} from @${senderId.split('@')[0]}`,
          });
        }
      }
    } catch (e) {
      await sock.sendMessage(ownerJid, {
        text: `❌ Could not download view-once media: ${e.message}`
      });
    }
  } catch (e) {
    console.error('[NEXUS] View-Once handler error:', e.message);
  }
}

module.exports = { initialize, onMessage };
