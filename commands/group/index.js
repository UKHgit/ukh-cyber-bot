const { registerCommand } = require('../../core/command-system');

const groupStore = {};

registerCommand('group', async (ctx, args, fullArg) => {
  const { sock, remoteJid, isGroup } = ctx;

  if (!isGroup) {
    await sock.sendMessage(remoteJid, { text: '❌ This command works only in groups.' });
    return;
  }

  const metadata = await sock.groupMetadata(remoteJid);
  const text = `👥 *Group Info*\n\n` +
    `📛 Name: ${metadata.subject}\n` +
    `🆔 ID: ${metadata.id}\n` +
    `👤 Created: ${metadata.creation}\n` +
    `👥 Members: ${metadata.participants?.length || 0}\n` +
    `👑 Owner: ${metadata.owner || 'Unknown'}\n` +
    `🔒 Restrict: ${metadata.restrict ? 'Yes' : 'No'}\n` +
    `💬 Announce: ${metadata.announce ? 'Yes (only admins)' : 'No'}`;

  await sock.sendMessage(remoteJid, { text });
}, { aliases: ['ginfo', 'groupinfo'], category: 'group', description: 'Show current group info' });

registerCommand('tagall', async (ctx, args, fullArg) => {
  const { sock, remoteJid, isGroup, isOwner } = ctx;

  if (!isGroup) {
    await sock.sendMessage(remoteJid, { text: '❌ Works only in groups.' });
    return;
  }

  try {
    const metadata = await sock.groupMetadata(remoteJid);
    const participants = metadata.participants;
    const mentions = participants.map(p => p.id);

    const message = fullArg || '📢 *Attention everyone!*';
    await sock.sendMessage(remoteJid, { text: `👥 *Tag All*\n\n${message}`, mentions });
  } catch (e) {
    await sock.sendMessage(remoteJid, { text: `❌ Error: ${e.message}` });
  }
}, { aliases: ['mentionall', 'everyone'], category: 'group', description: 'Mention all group members' });

registerCommand('hidetag', async (ctx, args, fullArg) => {
  const { sock, remoteJid, isGroup } = ctx;

  if (!isGroup) {
    await sock.sendMessage(remoteJid, { text: '❌ Works only in groups.' });
    return;
  }

  try {
    const metadata = await sock.groupMetadata(remoteJid);
    const mentions = metadata.participants.map(p => p.id);
    await sock.sendMessage(remoteJid, { text: fullArg || '🔇 Silent notification', mentions });
  } catch (e) {
    await sock.sendMessage(remoteJid, { text: `❌ Error: ${e.message}` });
  }
}, { aliases: ['ht'], category: 'group', description: 'Silently tag everyone (hidetag)' });

registerCommand('welcome', async (ctx, args, fullArg) => {
  const { sock, remoteJid, isGroup } = ctx;

  if (!isGroup) {
    await sock.sendMessage(remoteJid, { text: '❌ Works only in groups.' });
    return;
  }

  const state = fullArg?.toLowerCase();
  if (state === 'on' || state === 'true') {
    groupStore[`welcome_${remoteJid}`] = true;
    await sock.sendMessage(remoteJid, { text: '✅ Welcome messages enabled for this group.' });
  } else if (state === 'off' || state === 'false') {
    delete groupStore[`welcome_${remoteJid}`];
    await sock.sendMessage(remoteJid, { text: '❌ Welcome messages disabled for this group.' });
  } else {
    const status = groupStore[`welcome_${remoteJid}`] ? 'ON' : 'OFF';
    await sock.sendMessage(remoteJid, { text: `ℹ️ Welcome messages are currently *${status}*.\nUse: welcome on/off` });
  }
}, { aliases: ['greet'], category: 'group', description: 'Toggle welcome messages for new members' });

registerCommand('poll', async (ctx, args, fullArg) => {
  const { sock, remoteJid, isGroup } = ctx;

  if (!fullArg || !fullArg.includes('|')) {
    await sock.sendMessage(remoteJid, {
      text: 'Usage: poll <question> | <option1> | <option2> | ...\n\nExample: poll Best color? | Red | Blue | Green'
    });
    return;
  }

  const parts = fullArg.split('|').map(s => s.trim());
  const question = parts[0];
  const options = parts.slice(1);

  if (options.length < 2) {
    await sock.sendMessage(remoteJid, { text: '❌ Need at least 2 options.' });
    return;
  }
  if (options.length > 12) {
    await sock.sendMessage(remoteJid, { text: '❌ Max 12 options allowed.' });
    return;
  }

  try {
    await sock.sendMessage(remoteJid, {
      poll: { name: question, values: options, selectableCount: 1 }
    });
  } catch (e) {
    await sock.sendMessage(remoteJid, { text: `❌ Error: ${e.message}` });
  }
}, { aliases: ['vote'], category: 'group', description: 'Create a poll in the group' });
