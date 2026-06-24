const config = require('../config');

const plugins = [];

function registerPlugin(name, handler) {
  plugins.push({ name, handler });
}

async function registerPlugins(sock) {
  const antiDelete = require('./anti-delete');
  const viewOnce = require('./view-once');
  const statusSaver = require('./status-saver');

  if (config.antiDelete) {
    registerPlugin('anti-delete', antiDelete);
    antiDelete.initialize(sock);
    console.log('[NEXUS] Plugin: Anti-Delete loaded');
  }

  registerPlugin('view-once', viewOnce);
  viewOnce.initialize(sock);
  console.log('[NEXUS] Plugin: View-Once Recovery loaded');

  registerPlugin('status-saver', statusSaver);
  statusSaver.initialize(sock);
  console.log('[NEXUS] Plugin: Status Saver loaded');

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    for (const msg of messages) {
      for (const plugin of plugins) {
        try {
          if (plugin.handler.onMessage) {
            await plugin.handler.onMessage(sock, msg, type);
          }
        } catch (e) {
          console.error(`[NEXUS] Plugin ${plugin.name} error:`, e.message);
        }
      }
    }
  });
}

async function handleMediaMessage(context) {
  for (const plugin of plugins) {
    try {
      if (plugin.handler.onMedia) {
        await plugin.handler.onMedia(context);
      }
    } catch (e) {
      console.error(`[NEXUS] Plugin ${plugin.name} media error:`, e.message);
    }
  }
}

module.exports = { registerPlugins, handleMediaMessage };
