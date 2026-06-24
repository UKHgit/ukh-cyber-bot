const http = require('http');
const config = require('./config');

let connectionStatus = {
  status: 'disconnected',
  qrCode: null,
  pairingCode: null,
  phoneNumber: config.ownerNumber || '',
  botName: config.botName,
  uptime: 0,
  startTime: Date.now(),
};

function setStatus(s) { connectionStatus.status = s; }
function setQR(qr) { connectionStatus.qrCode = qr; }
function setPairingCode(code) { connectionStatus.pairingCode = code; }

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  const url = new URL(req.url, `http://${req.headers.host}`);

  // Health check for Koyeb
  if (url.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', bot: config.botName }));
    return;
  }

  if (req.method === 'GET' && url.pathname === '/status') {
    connectionStatus.uptime = Math.floor((Date.now() - connectionStatus.startTime) / 1000);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(connectionStatus));
    return;
  }

  if (req.method === 'POST' && url.pathname === '/pair') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const { phone } = JSON.parse(body);
        if (phone) {
          connectionStatus.phoneNumber = phone;
          config.ownerNumber = phone;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, message: 'Phone number updated. Restart bot to generate pairing code.' }));
        } else {
          res.writeHead(400); res.end(JSON.stringify({ error: 'Phone number required' }));
        }
      } catch { res.writeHead(400); res.end(JSON.stringify({ error: 'Invalid JSON' })); }
    });
    return;
  }

  res.writeHead(404); res.end('Not found');
});

function startServer() {
  const port = process.env.PORT || process.env.BOT_API_PORT || 3001;
  server.listen(port, '0.0.0.0', () => {
    console.log(`[UKH] Status API running on port ${port} (0.0.0.0)`);
  });
}

module.exports = { startServer, setStatus, setQR, setPairingCode, getStatus: () => connectionStatus };
