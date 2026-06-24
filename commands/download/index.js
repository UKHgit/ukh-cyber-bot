const { registerCommand } = require('../../core/command-system');
const config = require('../../config');
const axios = require('axios');

require('./youtube');
require('./tiktok');
require('./instagram');
require('./facebook');

registerCommand('download', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;
  const url = fullArg;

  if (!url) {
    await sock.sendMessage(remoteJid, {
      text: `📥 *Download Commands*\n\n` +
        `🎵 *youtube* or *play* - Download YouTube (sends quality options)\n` +
        `📱 *tiktok* - Download TikTok (no watermark)\n` +
        `📸 *instagram* - Download Instagram reels/posts\n` +
        `📘 *facebook* - Download Facebook videos\n` +
        `🎤 *lyrics* - Get song lyrics\n\n` +
        `💡 *Just send me a link* and I'll detect the platform automatically!`
    });
    return;
  }

  await sock.sendMessage(remoteJid, { text: `🔍 Detecting platform for: ${url}` });

  const platforms = [
    { pattern: /youtube|youtu\.be/, cmd: 'youtube' },
    { pattern: /tiktok/, cmd: 'tiktok' },
    { pattern: /instagram|instagr\.am/, cmd: 'instagram' },
    { pattern: /facebook|fb\.watch|fb\.com/, cmd: 'facebook' },
  ];

  for (const p of platforms) {
    if (p.pattern.test(url)) {
      const { processCommand } = require('../../core/command-system');
      await processCommand(ctx, `${p.cmd} ${url}`);
      return;
    }
  }

  await sock.sendMessage(remoteJid, { text: '❌ Unsupported URL. Supported platforms: YouTube, TikTok, Instagram, Facebook' });
}, { aliases: ['dl', 'save'], category: 'download', description: 'Universal downloader - detect and download from links' });
