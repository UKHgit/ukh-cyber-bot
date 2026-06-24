const config = require('../config');
const { processCommand } = require('./command-system');
const { detectIntent } = require('./nlp-engine');

exports.handleMessage = async (sock, msg) => {
  try {
    const key = msg.key;
    const remoteJid = key.remoteJid;
    const fromMe = key.fromMe;
    const pushName = msg.pushName || 'User';
    const messageType = Object.keys(msg.message || {})[0];
    
    // Extract text content from different message types
    let messageContent = '';
    
    if (msg.message?.conversation) {
      messageContent = msg.message.conversation;
    } else if (msg.message?.extendedTextMessage?.text) {
      messageContent = msg.message.extendedTextMessage.text;
    } else if (msg.message?.imageMessage?.caption) {
      messageContent = msg.message.imageMessage.caption;
    } else if (msg.message?.videoMessage?.caption) {
      messageContent = msg.message.videoMessage.caption;
    } else if (msg.message?.documentMessage?.caption) {
      messageContent = msg.message.documentMessage.caption;
    } else if (msg.message?.buttonsResponseMessage?.selectedButtonId) {
      // Button clicks are handled by the waitForButtonResponse listener
      return;
    } else if (msg.message?.listResponseMessage?.singleSelectReply?.selectedRowId) {
      messageContent = msg.message.listResponseMessage.singleSelectReply.selectedRowId;
    }

    if (!messageContent && !['imageMessage', 'videoMessage', 'audioMessage', 'documentMessage'].includes(messageType)) return;
    if (fromMe) return;

    const isGroup = remoteJid.endsWith('@g.us');
    const ownerJid = config.ownerNumber?.includes('@') ? config.ownerNumber : config.ownerNumber + '@s.whatsapp.net';
    const isOwner = remoteJid === ownerJid;

    // Auto-read messages if enabled
    if (config.autoRead && messageContent) {
      try { await sock.readMessages([key]); } catch {}
    }

    const senderId = key.participant || remoteJid;
    const senderName = pushName || 'Unknown';

    const context = {
      sock,
      msg,
      key,
      remoteJid,
      senderId,
      senderName,
      pushName,
      isGroup,
      isOwner,
      messageType,
      messageContent: messageContent.trim(),
    };

    // Process text commands
    if (messageContent.trim()) {
      const prefix = config.prefix;

      if (!prefix) {
        // No prefix mode - use NLP for everything
        await detectIntent(context);
      } else if (messageContent.startsWith(prefix)) {
        // Prefix mode - extract command after prefix
        const commandText = messageContent.slice(prefix.length).trim();
        await processCommand(context, commandText);
      } else {
        // Has prefix but message doesn't start with it - still try NLP
        await detectIntent(context);
      }
    }

    // Handle media messages for plugins (anti-delete, status saver, etc.)
    if (['imageMessage', 'videoMessage', 'audioMessage', 'documentMessage'].includes(messageType)) {
      const { handleMediaMessage } = require('../plugins');
      await handleMediaMessage(context);
    }

  } catch (err) {
    console.error('[UKH] Message handler error:', err);
  }
};
