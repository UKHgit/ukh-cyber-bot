const config = require('../config');

let sock;
const deletedMessages = new Map();

function initialize(s) {
  sock = s;
  if (!sock) return;

  sock.ev.on('messages.update', async (updates) => {
    for (const update of updates) {
      if (!update.key || !update.update?.messageStubType) continue;

      if (update.update.messageStubType === 'REVOKE') {
        const originalKey = {
          remoteJid: update.key.remoteJid,
          fromMe: update.key.fromMe,
          id: update.key.id,
          participant: update.key.participant,
        };

        const senderId = update.key.participant || update.key.remoteJid;
        const chatId = update.key.remoteJid;

        if (!deletedMessages.has(update.key.id)) continue;
        const cachedMsg = deletedMessages.get(update.key.id);

        const ownerJid = config.ownerNumber?.includes('@')
          ? config.ownerNumber
          : config.ownerNumber + '@s.whatsapp.net';

        let forwardText = `🚨 *Deleted Message Recovered*\n\n`;
        forwardText += `👤 From: @${senderId.split('@')[0]}\n`;
        forwardText += `💬 Chat: ${chatId.endsWith('@g.us') ? 'Group' : 'Private'}\n`;
        forwardText += `🕐 Time: ${new Date().toLocaleString()}\n\n`;

        if (cachedMsg.text) {
          forwardText += `📝 *Content:* ${cachedMsg.text}`;
          await sock.sendMessage(ownerJid, { text: forwardText });
        } else if (cachedMsg.mediaType) {
          forwardText += `📎 *Media type:* ${cachedMsg.mediaType}`;
          await sock.sendMessage(ownerJid, { text: forwardText });
        }

        deletedMessages.delete(update.key.id);
      }
    }
  });
}

async function onMessage(sock, msg, type) {
  if (!config.antiDelete) return;

  const key = msg.key;
  const messageContent = msg.message?.conversation ||
    msg.message?.extendedTextMessage?.text || '';

  if (messageContent) {
    deletedMessages.set(key.id, { text: messageContent });
    setTimeout(() => deletedMessages.delete(key.id), 300000);
  }

  if (msg.message?.imageMessage) {
    deletedMessages.set(key.id, { mediaType: 'Image 📷' });
    setTimeout(() => deletedMessages.delete(key.id), 300000);
  } else if (msg.message?.videoMessage) {
    deletedMessages.set(key.id, { mediaType: 'Video 🎥' });
    setTimeout(() => deletedMessages.delete(key.id), 300000);
  } else if (msg.message?.audioMessage) {
    deletedMessages.set(key.id, { mediaType: 'Audio 🎵' });
    setTimeout(() => deletedMessages.delete(key.id), 300000);
  } else if (msg.message?.documentMessage) {
    deletedMessages.set(key.id, { mediaType: 'Document 📄' });
    setTimeout(() => deletedMessages.delete(key.id), 300000);
  }
}

module.exports = { initialize, onMessage };
