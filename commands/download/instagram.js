const { registerCommand } = require('../../core/command-system');
const axios = require('axios');
const config = require('../../config');

async function downloadInstagram(url) {
  try {
    const { data } = await axios.get(`https://instagram-downloader-download-instagram-videos-stories.p.rapidapi.com/index`, {
      params: { url },
      headers: {
        'x-rapidapi-key': process.env.RAPIDAPI_KEY || '',
        'x-rapidapi-host': 'instagram-downloader-download-instagram-videos-stories.p.rapidapi.com'
      },
      timeout: 15000
    });

    if (data && data.media) {
      return data.media;
    }
  } catch {}

  return null;
}

registerCommand('instagram', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;
  const url = fullArg;

  if (!url || !url.includes('instagram.com') && !url.includes('instagr.am')) {
    await sock.sendMessage(remoteJid, { text: '❌ Send a valid Instagram URL.\nUsage: instagram <url>' });
    return;
  }

  await sock.sendMessage(remoteJid, { text: '⏳ Downloading Instagram media...' });

  try {
    const media = await downloadInstagram(url);
    if (!media || media.length === 0) {
      await sock.sendMessage(remoteJid, { text: '❌ Could not download. The content may be private.' });
      return;
    }

    for (const item of media) {
      if (item.type === 'video') {
        await sock.sendMessage(remoteJid, { video: { url: item.url }, caption: `📸 *Instagram*\n\nDownloaded via ${config.botName}` });
      } else {
        await sock.sendMessage(remoteJid, { image: { url: item.url }, caption: `📸 *Instagram*\n\nDownloaded via ${config.botName}` });
      }
    }
  } catch (e) {
    await sock.sendMessage(remoteJid, { text: `❌ Error: ${e.message}` });
  }
}, { aliases: ['ig', 'igdl'], category: 'download', description: 'Download Instagram reels/posts' });
