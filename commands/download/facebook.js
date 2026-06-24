const { registerCommand } = require('../../core/command-system');
const axios = require('axios');
const config = require('../../config');

registerCommand('facebook', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;
  const url = fullArg;

  if (!url || !url.includes('facebook.com') && !url.includes('fb.watch') && !url.includes('fb.com')) {
    await sock.sendMessage(remoteJid, { text: '❌ Send a valid Facebook URL.\nUsage: facebook <url>' });
    return;
  }

  await sock.sendMessage(remoteJid, { text: '⏳ Downloading Facebook video...' });

  try {
    const { data } = await axios.get(`https://facebook-video-downloader.p.rapidapi.com/facebook-video-download`, {
      params: { url, quality: 'hd' },
      headers: {
        'x-rapidapi-key': process.env.RAPIDAPI_KEY || '',
        'x-rapidapi-host': 'facebook-video-downloader.p.rapidapi.com'
      },
      timeout: 15000
    });

    const videoUrl = data?.result?.hd || data?.result?.sd || data?.video_url || data?.download_url;

    if (!videoUrl) {
      await sock.sendMessage(remoteJid, { text: '❌ Could not extract video URL.' });
      return;
    }

    await sock.sendMessage(remoteJid, {
      video: { url: videoUrl },
      caption: `📘 *Facebook Downloader*\n\nDownloaded via ${config.botName}`,
    });
  } catch (e) {
    await sock.sendMessage(remoteJid, { text: `❌ Error: ${e.message}` });
  }
}, { aliases: ['fb', 'fbdl'], category: 'download', description: 'Download Facebook videos' });
