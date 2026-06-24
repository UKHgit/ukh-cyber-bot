const { registerCommand } = require('../../core/command-system');
const axios = require('axios');
const cheerio = require('cheerio');

const PAST_PAPER_SOURCES = [
  { name: 'Physics.lk', url: 'https://physics.lk', searchUrl: 'https://physics.lk/?s=' },
  { name: 'PastPapers.Wiki', url: 'https://pastpapers.wiki', searchUrl: 'https://pastpapers.wiki/?s=' },
  { name: 'E-Thaksalawa', url: 'https://e-thaksalawa.moe.gov.lk', searchUrl: 'https://e-thaksalawa.moe.gov.lk/?s=' },
];

async function searchPastPapers(query) {
  const results = [];

  for (const source of PAST_PAPER_SOURCES) {
    try {
      const { data } = await axios.get(`${source.searchUrl}${encodeURIComponent(query)}`, {
        timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0' }
      });
      const $ = cheerio.load(data);

      $('article, .post, .result, .search-result, .item').slice(0, 5).each((i, el) => {
        const title = $(el).find('h2, h3, .title, .entry-title').text().trim();
        const link = $(el).find('a').first().attr('href');
        if (title && link) {
          results.push({ title, url: link.startsWith('http') ? link : `${source.url}${link}`, source: source.name });
        }
      });
    } catch {}
  }

  return results.slice(0, 15);
}

registerCommand('pastpaper', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;

  if (!fullArg) {
    await sock.sendMessage(remoteJid, {
      text: `📚 *Past Papers Finder*\n\n` +
        `Search for past exam papers from Sri Lankan educational sources.\n\n` +
        `Usage: pastpaper <subject or exam>\n` +
        `Example: pastpaper GCE AL Physics 2023\n` +
        `Example: pastpaper Grade 5 Scholarship Maths\n\n` +
        `Searches: physics.lk, pastpapers.wiki, e-thaksalawa`
    });
    return;
  }

  await sock.sendMessage(remoteJid, { text: `🔍 Searching for "${fullArg}"...` });

  try {
    const results = await searchPastPapers(fullArg);

    if (results.length === 0) {
      await sock.sendMessage(remoteJid, {
        text: `❌ No results found for "${fullArg}".\n\nTry different keywords or visit:\n📌 pastpapers.wiki\n📌 physics.lk\n📌 e-thaksalawa.moe.gov.lk`
      });
      return;
    }

    let msg = `📚 *Past Papers Results: "${fullArg}"*\n\n`;
    results.forEach((r, i) => {
      msg += `${i + 1}. *${r.title}*\n`;
      msg += `   📎 ${r.url}\n`;
      msg += `   📌 Source: ${r.source}\n\n`;
    });
    msg += `_Click the links above to download PDFs._\n_Send "pastpaper <new search>" to search again._`;

    const chunks = msg.match(/.{1,4000}/g) || [msg];
    for (const chunk of chunks) {
      await sock.sendMessage(remoteJid, { text: chunk });
    }
  } catch (e) {
    await sock.sendMessage(remoteJid, { text: `❌ Search error: ${e.message}` });
  }
}, { aliases: ['pp', 'papers', 'exam'], category: 'tools', description: 'Search past exam papers from Sri Lankan educational sites' });

registerCommand('weather', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;

  if (!fullArg) {
    await sock.sendMessage(remoteJid, { text: 'Usage: weather <city name>\nExample: weather Colombo' });
    return;
  }

  try {
    const { data } = await axios.get(`https://wttr.in/${encodeURIComponent(fullArg)}?format=%C+%t+%h+%w`, {
      timeout: 10000
    });
    await sock.sendMessage(remoteJid, { text: `🌤️ *Weather: ${fullArg}*\n\n${data}` });
  } catch {
    const aiCmd = require('../../core/command-system').getCommand('ai');
    if (aiCmd) {
      await aiCmd.handler(ctx, args, `What is the weather in ${fullArg}? Give a brief summary.`);
    }
  }
}, { aliases: ['wthr', 'temp'], category: 'tools', description: 'Check weather for any city' });
