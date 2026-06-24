const config = require('../config');

const commandRegistry = new Map();

function registerCommand(name, handler, { aliases = [], category = 'general', description = '' } = {}) {
  commandRegistry.set(name.toLowerCase(), { handler, aliases: aliases.map(a => a.toLowerCase()), category, description });
}

function getCommand(name) {
  const lower = name.toLowerCase();
  if (commandRegistry.has(lower)) return commandRegistry.get(lower);
  for (const [, cmd] of commandRegistry) {
    if (cmd.aliases.includes(lower)) return cmd;
  }
  return null;
}

function getAllCommands() {
  return Array.from(commandRegistry.entries()).map(([name, cmd]) => ({
    name,
    aliases: cmd.aliases,
    category: cmd.category,
    description: cmd.description,
  }));
}

async function processCommand(context, commandText) {
  const { sock, remoteJid, senderName, isOwner } = context;

  if (!commandText) {
    await showMenu(sock, remoteJid, senderName);
    return;
  }

  const parts = commandText.split(/\s+/);
  const cmdName = parts[0].toLowerCase();
  const args = parts.slice(1);
  const fullArg = args.join(' ');

  const cmd = getCommand(cmdName);

  if (!cmd) {
    await sock.sendMessage(remoteJid, {
      text: `❌ Unknown command "${cmdName}". Type "menu" to see available commands.`
    });
    return;
  }

  if (cmd.category === 'admin' && !isOwner) {
    await sock.sendMessage(remoteJid, {
      text: '❌ This command is only for the bot owner.'
    });
    return;
  }

  try {
    await cmd.handler(context, args, fullArg);
  } catch (err) {
    console.error(`[NEXUS] Command "${cmdName}" error:`, err);
    await sock.sendMessage(remoteJid, {
      text: `❌ Error executing "${cmdName}": ${err.message}`
    });
  }
}

async function showMenu(sock, jid, name) {
  const categories = {};
  for (const [, cmd] of commandRegistry) {
    if (!categories[cmd.category]) categories[cmd.category] = [];
    categories[cmd.category].push(cmd);
  }

  let menuText = `╔══════════════════════╗\n`;
  menuText += `║   🤖 *${config.botName}*  ║\n`;
  menuText += `╚══════════════════════╝\n\n`;
  menuText += `👋 Hello *${name}*!\n\n`;

  for (const [cat, cmds] of Object.entries(categories)) {
    menuText += `*┏━ ${cat.toUpperCase()} ━┓*\n`;
    for (const cmd of cmds) {
      const prefix = config.prefix || '';
      menuText += `┃ ${prefix}${cmd.name}`;
      if (cmd.aliases.length) menuText += ` (${cmd.aliases.slice(0, 2).join(', ')})`;
      menuText += `\n`;
    }
    menuText += `┗${'━'.repeat(12)}┛\n\n`;
  }

  menuText += `💡 *You can also just send me a link or describe what you need!*\n`;
  menuText += `📱 Panel: ${config.panelUrl}\n`;

  await sock.sendMessage(jid, { text: menuText });
}

module.exports = { registerCommand, getCommand, getAllCommands, processCommand, showMenu };
