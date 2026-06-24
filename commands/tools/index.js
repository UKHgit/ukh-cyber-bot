const { registerCommand } = require('../../core/command-system');
const config = require('../../config');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

require('./pastpapers');

registerCommand('alive', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;
  const uptime = process.uptime();
  const hours = Math.floor(uptime / 3600);
  const minutes = Math.floor((uptime % 3600) / 60);

  await sock.sendMessage(remoteJid, {
    text: `🤖 *${config.botName}* is Alive!\n\n` +
      `⚡ Mode: ${config.mode}\n` +
      `⏱ Uptime: ${hours}h ${minutes}m\n` +
      `📊 Status: ✅ Connected\n` +
      `💻 Panel: ${config.panelUrl}`
  });
}, { aliases: ['ping', 'status'], category: 'tools', description: 'Check if bot is alive' });

registerCommand('qr', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;
  const text = fullArg || 'Nexus-MD';
  const QRCode = require('qrcode');

  try {
    const tempDir = path.join(__dirname, '../../temp');
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
    const filepath = path.join(tempDir, `qr_${Date.now()}.png`);

    await QRCode.toFile(filepath, text, { width: 400, margin: 2 });
    await sock.sendMessage(remoteJid, {
      image: { url: filepath },
      caption: `📱 QR Code for: ${text}`
    });
    fs.unlink(filepath, () => {});
  } catch (e) {
    await sock.sendMessage(remoteJid, { text: `❌ QR generation failed: ${e.message}` });
  }
}, { aliases: ['qrcode'], category: 'tools', description: 'Generate QR code from text/link' });

registerCommand('shorten', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;
  if (!fullArg) {
    await sock.sendMessage(remoteJid, { text: 'Usage: shorten <url>\nExample: shorten https://example.com/very/long/url' });
    return;
  }

  try {
    const { data } = await axios.get(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(fullArg)}`, { timeout: 10000 });
    await sock.sendMessage(remoteJid, { text: `🔗 *Shortened URL*\n\nOriginal: ${fullArg}\nShort: ${data}` });
  } catch {
    await sock.sendMessage(remoteJid, { text: '❌ Could not shorten URL.' });
  }
}, { aliases: ['tiny'], category: 'tools', description: 'Shorten any URL' });

registerCommand('sticker', async (ctx, args, fullArg) => {
  const { sock, remoteJid, msg } = ctx;

  const imageMsg = msg.message?.imageMessage;
  const quotedMsg = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
  const quotedImage = quotedMsg?.imageMessage;
  const quotedVideo = quotedMsg?.videoMessage;

  const mediaMsg = imageMsg || quotedImage || quotedVideo;

  if (!mediaMsg) {
    await sock.sendMessage(remoteJid, { text: '❌ Reply to an image or video with "sticker" to make a sticker.' });
    return;
  }

  await sock.sendMessage(remoteJid, { text: '⏳ Creating sticker...' });

  try {
    const buffer = await downloadMedia(sock, mediaMsg);
    await sock.sendMessage(remoteJid, {
      sticker: buffer,
      mimetype: 'image/webp',
      png: false
    });
  } catch (e) {
    await sock.sendMessage(remoteJid, { text: `❌ Sticker creation failed: ${e.message}` });
  }
}, { aliases: ['s', 'stick'], category: 'tools', description: 'Create sticker from image/video' });

async function downloadMedia(sock, mediaMsg) {
  const stream = await sock.downloadMediaMessage(
    { message: { [Object.keys(mediaMsg)[0] || 'imageMessage']: mediaMsg } },
    'buffer',
    {},
    { logger: console }
  );
  return stream;
}
