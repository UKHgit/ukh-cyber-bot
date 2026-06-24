const { registerCommand } = require('../../core/command-system');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const config = require('../../config');

async function downloadTikTok(url) {
  const tempDir = path.join(__dirname, '../../temp');
  if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

  try {
    const rapidApiKey = process.env.RAPIDAPI_KEY || '';
    const response = await axios.get('https://tiktok-video-no-watermark2.p.rapidapi.com/', {
      params: { url, hd: '1' },
      headers: {
        'x-rapidapi-key': rapidApiKey || 'test',
        'x-rapidapi-host': 'tiktok-video-no-watermark2.p.rapidapi.com'
      },
      timeout: 10000
    });

    if (response.data && response.data.videoUrl) {
      return { videoUrl: response.data.videoUrl, title: response.data.title || 'TikTok Video' };
    }
  } catch {}

  try {
    const { data } = await axios.get(`https://tikwm.com/api/?url=${encodeURIComponent(url)}`, { timeout: 10000 });
    if (data.data) {
      return {
        videoUrl: data.data.play || data.data.hdplay,
        audioUrl: data.data.music,
        title: data.data.title || 'TikTok Video',
      };
    }
  } catch {}

  return null;
}

registerCommand('tiktok', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;
  const url = fullArg;

  if (!url || !url.includes('tiktok')) {
    await sock.sendMessage(remoteJid, { text: '❌ Please send a valid TikTok URL.\nUsage: tiktok <url>' });
    return;
  }

  await sock.sendMessage(remoteJid, { text: '⏳ Downloading TikTok video...' });

  try {
    const result = await downloadTikTok(url);
    if (!result || !result.videoUrl) {
      await sock.sendMessage(remoteJid, { text: '❌ Failed to download. The video may be private or unavailable.' });
      return;
    }

    await sock.sendMessage(remoteJid, {
      video: { url: result.videoUrl },
      caption: `📱 *TikTok Downloader*\n\n${result.title || ''}\n\nDownloaded via ${config.botName}`,
    });

    if (result.audioUrl) {
      await sock.sendMessage(remoteJid, {
        audio: { url: result.audioUrl },
        mimetype: 'audio/mpeg',
      });
    }
  } catch (e) {
    await sock.sendMessage(remoteJid, { text: `❌ Error: ${e.message}` });
  }
}, { aliases: ['tt', 'tiktokdl'], category: 'download', description: 'Download TikTok videos (no watermark)' });
