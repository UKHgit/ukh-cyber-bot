const config = require('../config');
const { getCommand, showMenu } = require('./command-system');
const { handleSearchSelection } = require('../commands/download/youtube');

const urlPatterns = {
  youtube: /(?:youtube\.com|youtu\.be|m\.youtube\.com)/i,
  tiktok: /(?:tiktok\.com|vm\.tiktok\.com)/i,
  instagram: /(?:instagram\.com|instagr\.am)/i,
  facebook: /(?:facebook\.com|fb\.watch|fb\.com)/i,
  twitter: /(?:twitter\.com|x\.com)/i,
  spotify: /(?:spotify\.com|open\.spotify\.com)/i,
  soundcloud: /(?:soundcloud\.com)/i,
};

async function detectIntent(context) {
  const { sock, remoteJid, messageContent, senderName } = context;
  if (!messageContent) return;

  const text = messageContent.trim();

  // Check if it's a number reply (search result selection)
  if (/^[1-5]$/.test(text.trim())) {
    const handled = await handleSearchSelection(context);
    if (handled) return;
  }

  // Check for URLs
  const matchedUrl = checkForUrl(text);
  if (matchedUrl) {
    await handleUrlDownload(context, matchedUrl);
    return;
  }

  // Help / Menu commands
  if (/^(menu|help|commands?|start|hi|hello|hey)\b/i.test(text)) {
    await showMenu(sock, remoteJid, senderName);
    return;
  }

  // "song <name>" or "play <name>" or "music <name>" → search + download audio
  const songMatch = text.match(/^(song|play|music|listen)\s+(.+)/i);
  if (songMatch) {
    const query = songMatch[2].trim();
    if (query) {
      const songCmd = getCommand('song');
      if (songCmd) {
        await songCmd.handler(context, [query], query);
        return;
      }
    }
  }

  // "video <name>" or "watch <name>" → search + download video
  const videoMatch = text.match(/^(video|watch|mp4)\s+(.+)/i);
  if (videoMatch) {
    const query = videoMatch[2].trim();
    if (query) {
      const videoCmd = getCommand('video');
      if (videoCmd) {
        await videoCmd.handler(context, [query], query);
        return;
      }
    }
  }

  // "download/save <url>" or "download/save <name>"
  const dlMatch = text.match(/^(download|save|get|fetch)\s+(.+)/i);
  if (dlMatch) {
    const query = dlMatch[2].trim();
    const dlUrl = checkForUrl(query);
    if (dlUrl) {
      await handleUrlDownload(context, dlUrl);
      return;
    }
    const dlCmd = getCommand('download');
    if (dlCmd) {
      await dlCmd.handler(context, [query], query);
      return;
    }
  }

  // "translate <text> to <lang>"
  const trMatch = text.match(/^translate\s+(.+?)\s+to\s+(.+)/i);
  if (trMatch) {
    const trCmd = getCommand('translate');
    if (trCmd) {
      await trCmd.handler(context, [trMatch[0]], trMatch[0]);
      return;
    }
  }

  // "weather <city>"
  const wMatch = text.match(/^weather\s+(.+)/i);
  if (wMatch) {
    const wCmd = getCommand('weather');
    if (wCmd) {
      await wCmd.handler(context, [wMatch[1]], wMatch[1]);
      return;
    }
  }

  // "define <word>" or "meaning of <word>"
  const defMatch = text.match(/^(define|meaning|definition)\s+(?:of\s+)?(.+)/i);
  if (defMatch) {
    const defCmd = getCommand('define');
    if (defCmd) {
      await defCmd.handler(context, [defMatch[2]], defMatch[2]);
      return;
    }
  }

  // "pastpaper <query>" or "exam <query>"
  const ppMatch = text.match(/^(past[\s]?paper|exam|papers?)\s+(.+)/i);
  if (ppMatch) {
    const ppCmd = getCommand('pastpaper');
    if (ppCmd) {
      await ppCmd.handler(context, [ppMatch[2]], ppMatch[2]);
      return;
    }
  }

  // "ai <question>" or "ask <question>" or any long text
  if (/^(ai|ask|chat|gemini|what|who|why|how|where|when|tell|explain)\b/i.test(text) || text.length > 15) {
    const aiCmd = getCommand('ai');
    if (aiCmd) {
      await aiCmd.handler(context, [text], text);
      return;
    }
  }
}

function checkForUrl(text) {
  const urlRegex = /(https?:\/\/[^\s]+)/gi;
  const match = text.match(urlRegex);
  return match ? match[0] : null;
}

async function handleUrlDownload(context, url) {
  const { sock, remoteJid } = context;

  for (const [platform, pattern] of Object.entries(urlPatterns)) {
    if (pattern.test(url)) {
      const cmdName = platform === 'youtube' ? 'youtube' : platform;
      const cmd = getCommand(cmdName);
      if (cmd) {
        await sock.sendMessage(remoteJid, {
          text: `🔍 Detected ${platform.charAt(0).toUpperCase() + platform.slice(1)} link! Processing...`
        });
        await cmd.handler(context, [url], url);
        return;
      }
    }
  }

  await sock.sendMessage(remoteJid, {
    text: '❌ Unsupported URL. Supported: YouTube, TikTok, Instagram, Facebook'
  });
}

module.exports = { detectIntent };
