const { registerCommand } = require('../../core/command-system');
const config = require('../../config');
const axios = require('axios');

async function queryGemini(prompt, apiKey) {
  try {
    const { GoogleGenerativeAI } = require('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(apiKey || config.geminiKey || process.env.GEMINI_KEY);
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
    const result = await model.generateContent(prompt);
    return result.response.text();
  } catch {
    try {
      const { data } = await axios.post(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey || config.geminiKey}`, {
        contents: [{ parts: [{ text: prompt }] }]
      });
      return data?.candidates?.[0]?.content?.parts?.[0]?.text || 'No response.';
    } catch (e) {
      throw new Error('AI service unavailable. Check your API key.');
    }
  }
}

registerCommand('ai', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;

  if (!fullArg) {
    await sock.sendMessage(remoteJid, { text: '🤖 *AI Assistant*\n\nAsk me anything! Usage: ai <your question>\n\nExample: ai what is the capital of France?' });
    return;
  }

  await sock.sendMessage(remoteJid, { text: '🤔 Thinking...' });

  try {
    const response = await queryGemini(fullArg);
    const chunks = response.match(/.{1,4000}/g) || [response];
    for (const chunk of chunks) {
      await sock.sendMessage(remoteJid, { text: `🤖 *AI Response*\n\n${chunk}` });
    }
  } catch (e) {
    await sock.sendMessage(remoteJid, { text: `❌ AI Error: ${e.message}` });
  }
}, { aliases: ['chat', 'ask', 'gemini', 'gpt'], category: 'ai', description: 'Chat with AI (Gemini)' });

registerCommand('translate', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;

  if (!fullArg || !fullArg.includes(' to ')) {
    await sock.sendMessage(remoteJid, { text: 'Usage: translate <text> to <language>\nExample: translate Hello to Sinhala' });
    return;
  }

  const parts = fullArg.split(' to ');
  const text = parts[0].trim();
  const targetLang = parts.slice(1).join(' to ').trim();

  if (!text || !targetLang) {
    await sock.sendMessage(remoteJid, { text: '❌ Please specify text and target language.' });
    return;
  }

  try {
    const response = await queryGemini(`Translate the following text to ${targetLang}. Only return the translation, nothing else:\n\n${text}`);
    await sock.sendMessage(remoteJid, {
      text: `🌐 *Translation to ${targetLang}*\n\n📝 Original: ${text}\n🔄 Translation: ${response}`
    });
  } catch (e) {
    await sock.sendMessage(remoteJid, { text: `❌ Translation failed: ${e.message}` });
  }
}, { aliases: ['tr', 'tl'], category: 'ai', description: 'Translate text to any language' });

registerCommand('define', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;
  if (!fullArg) {
    await sock.sendMessage(remoteJid, { text: 'Usage: define <word>' });
    return;
  }

  try {
    const response = await queryGemini(`Define the word "${fullArg}" in simple terms. Include pronunciation, part of speech, and an example sentence.`);
    await sock.sendMessage(remoteJid, { text: `📖 *Dictionary: ${fullArg}*\n\n${response}` });
  } catch (e) {
    await sock.sendMessage(remoteJid, { text: `❌ Error: ${e.message}` });
  }
}, { aliases: ['dict', 'meaning'], category: 'ai', description: 'Get word definitions' });
