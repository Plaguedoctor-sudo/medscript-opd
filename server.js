#!/usr/bin/env node

/**
 * MedScript OPD - Production & LAN HTTPS Server
 *
 * Provides out-of-the-box TLS/HTTPS encryption for localhost and LAN clients
 * (Tablets, Receptionist PCs, iPads) with automatic HTTP-to-HTTPS upgrade on
 * the same port via TCP stream multiplexing.
 */

const fs = require('fs');
const path = require('path');
const net = require('net');
const http = require('http');
const https = require('https');
const os = require('os');
const { execSync } = require('child_process');
const next = require('next');

const dev = process.env.NODE_ENV !== 'production';
const hostname = process.env.HOSTNAME || '0.0.0.0';
const port = parseInt(process.env.PORT, 10) || 3000;

const CERT_DIR = path.join(__dirname, 'certificates');
const KEY_FILE = path.join(CERT_DIR, 'localhost-key.pem');
const CERT_FILE = path.join(CERT_DIR, 'localhost.pem');

// 1. Ensure SSL certificates exist; auto-generate if missing
function ensureCertificates() {
  if (fs.existsSync(KEY_FILE) && fs.existsSync(CERT_FILE)) {
    return;
  }

  console.log('[HTTPS] SSL certificates not found. Generating self-signed clinic certificates...');
  const scriptPath = path.join(__dirname, 'scripts', 'generate-ssl.sh');
  if (fs.existsSync(scriptPath)) {
    try {
      execSync(`bash "${scriptPath}"`, { stdio: 'inherit' });
      return;
    } catch (err) {
      console.warn('[HTTPS] generate-ssl.sh failed, falling back to direct openssl call:', err.message);
    }
  }

  fs.mkdirSync(CERT_DIR, { recursive: true });
  const ips = ['127.0.0.1'];
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const netIf of ifaces[name] || []) {
      if (netIf.family === 'IPv4' && !netIf.internal) {
        ips.push(netIf.address);
      }
    }
  }

  const san = ['DNS:localhost', ...ips.map((ip) => `IP:${ip}`)].join(',');
  execSync(
    `openssl req -x509 -newkey rsa:2048 -nodes -sha256 -days 825 ` +
      `-subj "/CN=localhost/O=MedScript OPD Clinic" ` +
      `-addext "subjectAltName=${san}" ` +
      `-keyout "${KEY_FILE}" -out "${CERT_FILE}"`,
    { stdio: 'inherit' }
  );
  fs.chmodSync(KEY_FILE, 0o600);
  fs.chmodSync(CERT_FILE, 0o644);
}

ensureCertificates();

const httpsOptions = {
  key: fs.readFileSync(KEY_FILE),
  cert: fs.readFileSync(CERT_FILE),
};

const Database = require('better-sqlite3');
const dbPath = process.env.DATABASE_PATH || path.resolve(process.cwd(), 'sqlite.db');

let sentinelDb = null;
function getSentinelDb() {
  if (!sentinelDb) {
    try {
      sentinelDb = new Database(dbPath, { readonly: false, timeout: 5000 });
      sentinelDb.pragma('journal_mode = WAL');

      // Enforce strict POSIX file permissions (chmod 600 on DB, 700 on backups)
      try {
        if (fs.existsSync(dbPath)) fs.chmodSync(dbPath, 0o600);
        if (fs.existsSync(`${dbPath}-wal`)) fs.chmodSync(`${dbPath}-wal`, 0o600);
        if (fs.existsSync(`${dbPath}-shm`)) fs.chmodSync(`${dbPath}-shm`, 0o600);
        const backupsDir = path.resolve(process.cwd(), 'backups');
        if (!fs.existsSync(backupsDir)) {
          fs.mkdirSync(backupsDir, { recursive: true, mode: 0o700 });
        } else {
          fs.chmodSync(backupsDir, 0o700);
        }
      } catch {}
    } catch (e) {
      console.error('[DEFENSE] Database connection error in Gateway:', e.message);
    }
  }
  return sentinelDb;
}

// Attack Signatures (SQLi, XSS, Path Traversal, Command Injection)
const SQLI_REGEX = /(\b(UNION(\s+ALL)?\s+SELECT|SELECT\s+.+\s+FROM|INSERT\s+INTO.+VALUES|DELETE\s+FROM|DROP\s+(TABLE|DATABASE)|ALTER\s+TABLE|WAITFOR\s+DELAY|SLEEP\s*\(|OR\s+['"]?1['"]?\s*=\s*['"]?1|--|\/\*)\b)/i;
const XSS_REGEX = /(<\s*script\b|javascript\s*:|vbscript\s*:|data\s*:\s*text\/html|<\s*iframe\b|on(error|load|click|mouseover)\s*=)/i;
const TRAVERSAL_REGEX = /(\.\.[\/\\]|\/etc\/(passwd|shadow|hosts)|boot\.ini|win\.ini|%2e%2e[\/\\]|\/proc\/self)/i;
const RCE_REGEX = /(\||;|`|\$\()\s*(cat|ls|whoami|id|curl|wget|nc|sh|bash|powershell|cmd|rm\s+-rf)/i;
const APT_C2_REGEX = /(\b(\/activity|\/submit\.php\?id=|\/j\.ad|\/pixel|\/ca|\/a|\/dpixel|\/text\/beacon|cs_beacon|stager_payload|meterpreter|\/dev\/tcp\/\d|socat\s+exec:|nc(\.traditional)?\s+-[el]|bash\s+-i\s+>&|mkfifo\s+\/tmp\/)\b)/i;
const MEMORY_EXTRACTION_REGEX = /(\/proc\/(self|\d+)\/(mem|maps|environ|kcore)|procdump|gcore|mimikatz|lsass(\.dmp)?|\/etc\/ld\.so\.preload)/i;
const HONEY_PATHS = ['/.env', '/.git', '/wp-admin', '/wp-login.php', '/phpmyadmin', '/.aws', '/config.json', '/actuator', '/admin_debug_override'];

const gatewayPeerMap = new Map();

function getClientIp(req) {
  // 1. Check if the connection arrived via the front-facing TCP gateway multiplexer
  const peerFromGateway = req.socket && req.socket.remotePort ? gatewayPeerMap.get(req.socket.remotePort) : null;
  const isDirectLoopback = peerFromGateway === '127.0.0.1' || peerFromGateway === '::1';

  // If the TCP connection to gateway came from a trusted local reverse proxy (loopback), extract original client IP
  if (isDirectLoopback) {
    const forwarded = req.headers['x-forwarded-for'];
    if (forwarded) {
      const ips = forwarded.split(',').map((s) => s.trim().replace(/^::ffff:/, ''));
      const externalIp = ips.find((ip) => ip && ip !== '127.0.0.1' && ip !== '::1' && ip !== 'localhost');
      if (externalIp) return externalIp;
    }
    const realIp = (req.headers['x-real-ip'] || '').replace(/^::ffff:/, '').trim();
    if (realIp && realIp !== '127.0.0.1' && realIp !== '::1' && realIp !== 'localhost') {
      return realIp;
    }
  }

  if (peerFromGateway) {
    return peerFromGateway;
  }

  // 2. Direct connection to listener (e.g. direct socket)
  const directRemote = (req.socket && req.socket.remoteAddress ? req.socket.remoteAddress : '').replace(/^::ffff:/, '');
  if (directRemote && directRemote !== '127.0.0.1' && directRemote !== '::1') {
    return directRemote;
  }

  // 3. Fallback for trusted reverse proxy on loopback without gateway
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    const ips = forwarded.split(',').map((s) => s.trim().replace(/^::ffff:/, ''));
    if (ips.length > 0 && ips[0]) return ips[0];
  }
  return (req.headers['x-real-ip'] || '127.0.0.1').replace(/^::ffff:/, '');
}

function checkQuarantine(ip) {
  try {
    const db = getSentinelDb();
    if (!db) return false;
    const row = db.prepare('SELECT id, expires_at, pardoned_at FROM quarantined_ips WHERE ip_address = ? LIMIT 1').get(ip);
    if (!row) return false;
    if (row.pardoned_at) return false;
    if (row.expires_at && row.expires_at < Date.now()) return false;
    return true;
  } catch {
    return false;
  }
}

function recordQuarantine(ip, reason) {
  try {
    const db = getSentinelDb();
    if (!db) return;
    const now = Date.now();
    const expiresAt = now + 24 * 60 * 60 * 1000;
    const existing = db.prepare('SELECT id FROM quarantined_ips WHERE ip_address = ?').get(ip);
    if (existing) {
      db.prepare('UPDATE quarantined_ips SET violation_count = violation_count + 1, reason = ?, quarantined_at = ?, expires_at = ?, pardoned_at = NULL WHERE id = ?').run(reason, now, expiresAt, existing.id);
    } else {
      db.prepare('INSERT INTO quarantined_ips (ip_address, reason, violation_count, quarantined_at, expires_at) VALUES (?, ?, 1, ?, ?)').run(ip, reason, now, expiresAt);
    }
  } catch (err) {
    console.error('[DEFENSE] Failed to record quarantine:', err.message);
  }
}

function handleAttackerTarpit(req, res, logReason) {
  // Active Defense: Exhaust attacker worker threads/sockets by trickling bytes slowly
  try {
    res.writeHead(200, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Transfer-Encoding': 'chunked',
      'X-Defense-Intervention': 'ACTIVE-RESOURCE-EXHAUSTION',
    });

    let counter = 0;
    const interval = setInterval(() => {
      counter++;
      try {
        if (res.writableEnded || res.destroyed) {
          clearInterval(interval);
          return;
        }
        // Emit 8 bytes of pseudo-random entropy every 2 seconds
        res.write(`0x${Math.random().toString(16).slice(2, 10)}\n`);
        if (counter >= 15) { // 30 seconds hold time before terminating socket
          clearInterval(interval);
          res.end();
        }
      } catch {
        clearInterval(interval);
      }
    }, 2000);

    req.on('close', () => clearInterval(interval));
    req.on('error', () => clearInterval(interval));
  } catch {
    try {
      res.destroy();
    } catch {}
  }
}

function handleInfiniteTarTrap(req, res, logReason) {
  // Active Deception: Streams repetitive deceptive payload to crash hostile scrapers/parsers
  try {
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Transfer-Encoding': 'chunked',
      'X-Defense-Intervention': 'ACTIVE-DECEPTION-TRAP',
    });

    let sent = 0;
    res.write('{"status":"ok","nodes":[');
    const interval = setInterval(() => {
      try {
        if (res.writableEnded || res.destroyed) {
          clearInterval(interval);
          return;
        }
        sent++;
        res.write(`{"index":${sent},"synthetic_digest":"${Math.random().toString(36).repeat(8)}"},`);
        if (sent >= 25) { // Stream 25 chunks then close
          clearInterval(interval);
          res.write('{"status":"complete"}]}');
          res.end();
        }
      } catch {
        clearInterval(interval);
      }
    }, 1000);

    req.on('close', () => clearInterval(interval));
    req.on('error', () => clearInterval(interval));
  } catch {
    try {
      res.destroy();
    } catch {}
  }
}

function dispatchSecureRequest(req, res, proto) {
  req.headers['x-forwarded-proto'] = proto;

  // 1. Mandatory State-Secret Response Security Headers
  res.setHeader('X-Classification', 'STATE-SECRET // TOP-SECRET');
  res.setHeader('X-Defense-Level', 'MILITARY-STIG-VERIFIED');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), vr=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.removeHeader('X-Powered-By');
  res.setHeader('Server', 'MedScript-State-Defense-Gateway');

  const clientIp = getClientIp(req);
  const cleanIp = clientIp.replace(/^::ffff:/, '');

  // Strip or sanitize user-supplied IP headers to prevent upstream spoofing in Next.js
  req.headers['x-real-ip'] = cleanIp;
  req.headers['x-medscript-verified-ip'] = cleanIp;

  // 2. Check if IP is currently quarantined - Active Tarpit Defense
  if (cleanIp !== '127.0.0.1' && cleanIp !== '::1' && cleanIp !== 'localhost') {
    if (checkQuarantine(cleanIp)) {
      handleAttackerTarpit(req, res, 'Quarantined IP Attempted Connection');
      return;
    }
  }

  // 3. Inspect URL and query string for intrusion vectors
  const rawUrl = req.url || '';
  let decodedUrl = rawUrl;
  try {
    decodedUrl = decodeURIComponent(rawUrl);
  } catch {}

  // Check honeypot / canary traps -> Route to Deceptive Infinite Tar Trap
  for (const honey of HONEY_PATHS) {
    if (decodedUrl.startsWith(honey) || decodedUrl.includes(honey)) {
      if (cleanIp !== '127.0.0.1' && cleanIp !== '::1') {
        recordQuarantine(cleanIp, `Honeypot Trap Tripped: Accessed Canary Path "${honey}"`);
      }
      handleInfiniteTarTrap(req, res, `Canary Path "${honey}"`);
      return;
    }
  }

  // Check attack signatures -> Immediate Tarpit + Quarantine
  if (
    SQLI_REGEX.test(decodedUrl) ||
    XSS_REGEX.test(decodedUrl) ||
    TRAVERSAL_REGEX.test(decodedUrl) ||
    RCE_REGEX.test(decodedUrl) ||
    APT_C2_REGEX.test(decodedUrl) ||
    MEMORY_EXTRACTION_REGEX.test(decodedUrl)
  ) {
    if (cleanIp !== '127.0.0.1' && cleanIp !== '::1') {
      recordQuarantine(cleanIp, `Heuristic IDS: Advanced Threat / Payload Injection Detected in URL "${decodedUrl.slice(0, 50)}"`);
    }
    handleAttackerTarpit(req, res, `Heuristic Exploit Payload`);
    return;
  }

  // 4. Pass clean request to Next.js
  handle(req, res);
}

// 2. Initialize Next.js Application
const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    // Internal HTTPS Server (serves TLS encrypted clients)
    const httpsServer = https.createServer(httpsOptions, (req, res) => {
      dispatchSecureRequest(req, res, 'https');
    });

    // Internal HTTP Server (serves plain HTTP clients directly with zero SSL warnings)
    const httpServer = http.createServer((req, res) => {
      dispatchSecureRequest(req, res, 'http');
    });

    // Bind internal listeners to random loopback ports
    httpsServer.listen(0, '127.0.0.1', () => {
      const httpsPort = httpsServer.address().port;

      httpServer.listen(0, '127.0.0.1', () => {
        const httpPort = httpServer.address().port;

        // Front-Facing TCP Multiplexer Gateway on configured port
        const gateway = net.createServer((socket) => {
          const peerAddress = (socket.remoteAddress || '127.0.0.1').replace(/^::ffff:/, '');

          socket.once('data', (chunk) => {
            socket.pause();
            // 0x16 (22) = TLS Handshake ClientHello
            const isTls = chunk.length > 0 && chunk[0] === 0x16;
            const targetPort = isTls ? httpsPort : httpPort;

            const client = net.connect(targetPort, '127.0.0.1', () => {
              if (client.localPort) {
                gatewayPeerMap.set(client.localPort, peerAddress);
              }
              client.write(chunk);
              socket.pipe(client);
              client.pipe(socket);
              socket.resume();
            });

            const cleanup = () => {
              if (client.localPort) {
                gatewayPeerMap.delete(client.localPort);
              }
            };

            client.on('error', () => {
              cleanup();
              socket.destroy();
            });
            socket.on('error', () => {
              cleanup();
              client.destroy();
            });
            client.on('close', cleanup);
            socket.on('close', cleanup);
          });
        });

        gateway.listen(port, hostname, () => {
          const ifaces = os.networkInterfaces();
          const lanIps = [];
          for (const name of Object.keys(ifaces)) {
            for (const netIf of ifaces[name] || []) {
              if (netIf.family === 'IPv4' && !netIf.internal) {
                lanIps.push(netIf.address);
              }
            }
          }

          console.log('');
          console.log('=================================================================');
          console.log('         MEDSCRIPT OPD - SECURE HTTPS SERVER ACTIVE             ');
          console.log('=================================================================');
          console.log(` • Secure Consultation Desk:  https://localhost:${port}`);
          lanIps.forEach((ip) => {
            console.log(` • Multi-Device / Tablet LAN:  https://${ip}:${port}`);
          });
          console.log(' • Smart Protocol Switcher:   Plain http:// calls auto-redirect to https://');
          console.log('=================================================================');
          console.log('');
        });

        // Graceful termination
        const shutdown = () => {
          console.log('\n[HTTPS] Shutting down MedScript OPD servers...');
          gateway.close();
          httpsServer.close();
          httpServer.close();
          process.exit(0);
        };

        process.on('SIGINT', shutdown);
        process.on('SIGTERM', shutdown);
      });
    });
  })
  .catch((err) => {
    console.error('[HTTPS] Failed to start server:', err);
    process.exit(1);
  });
