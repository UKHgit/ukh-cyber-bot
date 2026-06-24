const { registerCommand } = require('../../core/command-system');
const config = require('../../config');

registerCommand('setname', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;
  if (!fullArg) {
    await sock.sendMessage(remoteJid, { text: 'Usage: setname <new bot name>' });
    return;
  }
  config.botName = fullArg;
  await sock.sendMessage(remoteJid, { text: `✅ Bot name changed to: ${fullArg}` });
}, { aliases: ['botname'], category: 'admin', description: 'Change bot name (owner only)' });

registerCommand('setprefix', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;
  if (!fullArg) {
    await sock.sendMessage(remoteJid, { text: 'Usage: setprefix <new prefix>\nUse "none" to remove prefix (natural language mode)' });
    return;
  }
  config.prefix = fullArg === 'none' ? '' : fullArg;
  await sock.sendMessage(remoteJid, { text: `✅ Command prefix set to: ${fullArg === 'none' ? '(none - natural language)' : fullArg}` });
}, { aliases: ['prefix'], category: 'admin', description: 'Change command prefix (owner only)' });

registerCommand('mode', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;
  const mode = fullArg?.toLowerCase();
  if (mode !== 'public' && mode !== 'private') {
    await sock.sendMessage(remoteJid, { text: 'Usage: mode public | private\n• public = anyone can use\n• private = owner only' });
    return;
  }
  config.mode = mode;
  await sock.sendMessage(remoteJid, { text: `✅ Bot mode set to: ${mode}` });
}, { aliases: ['setmode'], category: 'admin', description: 'Switch between public/private mode' });

registerCommand('autoread', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;
  const state = fullArg?.toLowerCase();
  if (state === 'on') { config.autoRead = true; await sock.sendMessage(remoteJid, { text: '✅ Auto-read enabled.' }); }
  else if (state === 'off') { config.autoRead = false; await sock.sendMessage(remoteJid, { text: '❌ Auto-read disabled.' }); }
  else { await sock.sendMessage(remoteJid, { text: `Auto-read is currently ${config.autoRead ? 'ON' : 'OFF'}\nUsage: autoread on/off` }); }
}, { aliases: ['read'], category: 'admin', description: 'Toggle auto-read messages' });

registerCommand('restart', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;
  await sock.sendMessage(remoteJid, { text: '🔄 Restarting bot...' });
  process.exit(0);
}, { aliases: ['reboot'], category: 'admin', description: 'Restart the bot' });

registerCommand('broadcast', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;
  if (!fullArg) {
    await sock.sendMessage(remoteJid, { text: 'Usage: broadcast <message>\nSends a message to all chats.' });
    return;
  }
  await sock.sendMessage(remoteJid, { text: '📡 Broadcasting...' });
  try {
    const chats = Object.values(await sock.chats?.all?.() || {});
    let sent = 0;
    for (const chat of (Array.isArray(chats) ? chats : []).slice(0, 50)) {
      try {
        await sock.sendMessage(chat.id, {
          text: `📢 *Broadcast from ${config.botName}*\n\n${fullArg}`
        });
        sent++;
      } catch {}
    }
    await sock.sendMessage(remoteJid, { text: `✅ Broadcast sent to ${sent} chats.` });
  } catch (e) {
    await sock.sendMessage(remoteJid, { text: `❌ Broadcast error: ${e.message}` });
  }
}, { aliases: ['bc', 'announce'], category: 'admin', description: 'Broadcast message to all chats' });

registerCommand('join', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;
  if (!fullArg || !fullArg.includes('chat.whatsapp.com')) {
    await sock.sendMessage(remoteJid, { text: 'Usage: join <group invite link>' });
    return;
  }
  try {
    const code = fullArg.match(/chat\.whatsapp\.com\/([^\s/]+)/)?.[1];
    if (!code) throw new Error('Invalid link');
    const result = await sock.groupAcceptInvite(code);
    await sock.sendMessage(remoteJid, { text: `✅ Successfully joined group!` });
  } catch (e) {
    await sock.sendMessage(remoteJid, { text: `❌ Failed to join: ${e.message}` });
  }
}, { aliases: ['joingroup'], category: 'admin', description: 'Join a group via invite link' });

registerCommand('update', async (ctx, args, fullArg) => {
  const { sock, remoteJid } = ctx;
  await sock.sendMessage(remoteJid, { text: '🔄 Updating bot from GitHub...' });
  const { execSync } = require('child_process');
  try {
    execSync('git pull origin main', { stdio: 'pipe', timeout: 30000 });
    await sock.sendMessage(remoteJid, { text: '✅ Update complete! Restarting...' });
    process.exit(0);
  } catch (e) {
    await sock.sendMessage(remoteJid, { text: `❌ Update failed: ${e.message}` });
  }
}, { aliases: ['upgrade', 'gitpull'], category: 'admin', description: 'Pull latest update from GitHub' });
