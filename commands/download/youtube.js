const { registerCommand } = require('../../core/command-system');
const ytdl = require('ytdl-core');
const ytSearch = require('yt-search');
const fs = require('fs');
const path = require('path');
const config = require('../../config');

const searchCache = new Map();

async function searchYouTube(query) {
  const result = await ytSearch(query);
  return result.videos.slice(0, 5);
}

async function downloadYouTube(url, format, quality) {
  const tempDir = path.join(__dirname, '../../temp');
  if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

  const info = await ytdl.getInfo(url);
  const title = info.videoDetails.title.replace(/[^\w\s]/gi, '');
  const filename = `${title}_${Date.now()}.${format === 'audio' ? 'mp3' : 'mp4'}`;
  const filepath = path.join(tempDir, filename);

  return new Promise((resolve, reject) => {
    const options = {};
    
    if (format === 'audio') {
      options.filter = 'audioonly';
      options.quality = 'lowestaudio';
    } else {
      options.quality = quality || 'highest';
    }

    const stream = ytdl(url, options);
    const writeStream = fs.createWriteStream(filepath);

    stream.pipe(writeStream);
    writeStream.on('finish', () => resolve({ filepath, title, filename }));
    writeStream.on('error', reject);
    stream.on('error', reject);
  });
}

async function sendSearchResults(sock, remoteJid, query) {
  const searchResult = await searchYouTube(query || 'trending music');
  if (searchResult.length === 0) {
    await sock.sendMessage(remoteJid, { text: '❌ No results found.' });
    return null;
  }

  const cacheKey = `${remoteJid}_search`;
  searchCache.set(cacheKey, searchResult);
  setTimeout(() => searchCache.delete(cacheKey), 120000);

  let listText = `🔍 *Search Results for:* ${query}\n\n`;
  searchResult.forEach((v, i) => {
    listText += `┃ ${i + 1}. *${v.title}*\n`;
    listText += `┃    ⏱ ${v.timestamp} | 👤 ${v.author.name}\n`;
    listText += `┃    ──────────────────\n`;
  });
  listText += `\n📌 *Reply with the number* (1-5) to choose.\n`;
  listText += `Then I'll ask format & quality!`;

  await sock.sendMessage(remoteJid, { text: listText });
  return cacheKey;
}

registerCommand('youtube', async (ctx, args, fullArg) => {
  const { sock, remoteJid, msg } = ctx;
  let url = fullArg;

  if (!url || (!url.includes('youtube.com') && !url.includes('youtu.be'))) {
    await sendSearchResults(sock, remoteJid, url || 'trending music');
    return;
  }

  const buttons = [
    { buttonId: 'yt_audio', buttonText: { displayText: '🎵 Audio (MP3)' }, type: 1 },
    { buttonId: 'yt_video_low', buttonText: { displayText: '🎬 Video (360p)' }, type: 1 },
    { buttonId: 'yt_video_high', buttonText: { displayText: '🎬 Video (720p+)' }, type: 1 },
  ];

  const sentMsg = await sock.sendMessage(remoteJid, {
    text: `📥 *YouTube Downloader*\n\nChoose what to download:`,
    buttons,
    footer: config.botName,
  });

  const response = await waitForButtonResponse(sock, remoteJid, sentMsg.key);
  if (!response) {
    await sock.sendMessage(remoteJid, { text: '⏱️ Cancelled (timeout).' });
    return;
  }

  let format = 'video';
  let quality = 'highest';
  if (response === 'yt_audio') { format = 'audio'; }
  else if (response === 'yt_video_low') { quality = 'lowest'; }

  await sock.sendMessage(remoteJid, { text: `⏳ Downloading ${format === 'audio' ? '🎵 audio' : '🎬 video'}...` });

  try {
    const result = await downloadYouTube(url, format, quality);

    if (format === 'audio') {
      await sock.sendMessage(remoteJid, {
        audio: { url: result.filepath },
        mimetype: 'audio/mpeg',
        fileName: result.filename.replace('.mp3', ''),
      });
    } else {
      await sock.sendMessage(remoteJid, {
        video: { url: result.filepath },
        caption: `📹 *${result.title}*\nDownloaded via ${config.botName}`,
      });
    }

    fs.unlink(result.filepath, () => {});
  } catch (e) {
    await sock.sendMessage(remoteJid, { text: `❌ Download failed: ${e.message}` });
  }
}, { aliases: ['yt', 'play'], category: 'download', description: 'Download YouTube videos/audio' });

registerCommand('song', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;
  if (!fullArg) {
    await sock.sendMessage(remoteJid, { text: '🎵 Usage: song <name>\nExample: song Shape of You' });
    return;
  }
  await sock.sendMessage(remoteJid, { text: `🔍 Searching for "${fullArg}"...` });
  const searchResult = await searchYouTube(fullArg);
  if (searchResult.length === 0) {
    await sock.sendMessage(remoteJid, { text: '❌ No results found.' });
    return;
  }

  const cacheKey = `${remoteJid}_search`;
  searchCache.set(cacheKey, searchResult);
  setTimeout(() => searchCache.delete(cacheKey), 120000);

  let listText = `🎵 *Song Search Results:*\n\n`;
  searchResult.forEach((v, i) => {
    listText += `┃ ${i + 1}. *${v.title}*\n`;
    listText += `┃    🎤 ${v.author.name} | ⏱ ${v.timestamp}\n`;
    listText += `┃    ──────────────────\n`;
  });
  listText += `\n📌 *Reply with the number* (1-5) to download as MP3.`;

  await sock.sendMessage(remoteJid, { text: listText });
}, { aliases: ['music', 'audio'], category: 'download', description: 'Search and download songs as MP3 from YouTube' });

registerCommand('video', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;
  if (!fullArg) {
    await sock.sendMessage(remoteJid, { text: '🎬 Usage: video <name>\nExample: video funny cats' });
    return;
  }
  await sock.sendMessage(remoteJid, { text: `🔍 Searching for "${fullArg}"...` });
  const searchResult = await searchYouTube(fullArg);
  if (searchResult.length === 0) {
    await sock.sendMessage(remoteJid, { text: '❌ No results found.' });
    return;
  }

  const cacheKey = `${remoteJid}_search`;
  searchCache.set(cacheKey, searchResult);
  setTimeout(() => searchCache.delete(cacheKey), 120000);

  let listText = `🎬 *Video Search Results:*\n\n`;
  searchResult.forEach((v, i) => {
    listText += `┃ ${i + 1}. *${v.title}*\n`;
    listText += `┃    🎤 ${v.author.name} | ⏱ ${v.timestamp} | 👁 ${v.views}\n`;
    listText += `┃    ──────────────────\n`;
  });
  listText += `\n📌 *Reply with the number* (1-5). I'll ask quality next!`;

  await sock.sendMessage(remoteJid, { text: listText });
}, { aliases: ['mp4', 'watch'], category: 'download', description: 'Search and download videos from YouTube' });

registerCommand('lyrics', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;
  if (!fullArg) {
    await sock.sendMessage(remoteJid, { text: 'Usage: lyrics <song name>' });
    return;
  }

  try {
    const axios = require('axios');
    const encoded = encodeURIComponent(fullArg);
    const { data } = await axios.get(`https://api.lyrics.ovh/v1/${encoded}`, { timeout: 10000 });
    const lyrics = data.lyrics;
    if (!lyrics || lyrics === '') throw new Error('Not found');

    const chunks = lyrics.match(/.{1,4000}/g) || [lyrics];
    for (const chunk of chunks) {
      await sock.sendMessage(remoteJid, { text: `📝 *${fullArg}*\n\n${chunk}` });
    }
  } catch {
    await sock.sendMessage(remoteJid, { text: '❌ Lyrics not found. Try with artist name too.' });
  }
}, { aliases: ['lyric'], category: 'download', description: 'Get song lyrics' });

// Handle reply-based selection from search results
async function handleSearchSelection(context) {
  const { sock, remoteJid, messageContent } = context;
  const num = parseInt(messageContent.trim());
  if (isNaN(num) || num < 1 || num > 5) return false;

  const cacheKey = `${remoteJid}_search`;
  const results = searchCache.get(cacheKey);
  if (!results || num > results.length) return false;

  const selected = results[num - 1];
  searchCache.delete(cacheKey);

  await sock.sendMessage(remoteJid, {
    text: `✅ Selected: *${selected.title}*\nURL: ${selected.url}\n\nNow choose format:`,
    buttons: [
      { buttonId: 'yt_audio', buttonText: { displayText: '🎵 Audio (MP3)' }, type: 1 },
      { buttonId: 'yt_video_low', buttonText: { displayText: '🎬 Video (360p)' }, type: 1 },
      { buttonId: 'yt_video_high', buttonText: { displayText: '🎬 Video (720p+)' }, type: 1 },
    ],
    footer: config.botName,
  });

  const response = await waitForButtonResponse(sock, remoteJid, null);
  if (!response) return true;

  let format = 'video';
  let quality = 'highest';
  if (response === 'yt_audio') format = 'audio';
  else if (response === 'yt_video_low') quality = 'lowest';

  await sock.sendMessage(remoteJid, { text: `⏳ Downloading ${format === 'audio' ? '🎵' : '🎬'}...` });

  try {
    const result = await downloadYouTube(selected.url, format, quality);
    if (format === 'audio') {
      await sock.sendMessage(remoteJid, {
        audio: { url: result.filepath },
        mimetype: 'audio/mpeg',
        fileName: result.filename.replace('.mp3', ''),
      });
    } else {
      await sock.sendMessage(remoteJid, {
        video: { url: result.filepath },
        caption: `📹 *${result.title}*\nDownloaded via ${config.botName}`,
      });
    }
    fs.unlink(result.filepath, () => {});
  } catch (e) {
    await sock.sendMessage(remoteJid, { text: `❌ Error: ${e.message}` });
  }

  return true;
}

async function waitForButtonResponse(sock, jid, sentKey) {
  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      sock.ev.off('messages.upsert', listener);
      resolve(null);
    }, 60000);

    const listener = ({ messages }) => {
      for (const msg of messages) {
        if (msg.key.remoteJid !== jid) continue;
        if (msg.message?.buttonsResponseMessage?.selectedButtonId) {
          clearTimeout(timeout);
          sock.ev.off('messages.upsert', listener);
          resolve(msg.message.buttonsResponseMessage.selectedButtonId);
        }
      }
    };

    sock.ev.on('messages.upsert', listener);
  });
}

module.exports = { handleSearchSelection, searchYouTube, downloadYouTube };
