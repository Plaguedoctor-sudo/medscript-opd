#!/usr/bin/env node

/**
 * Secure App Starter - Unified Ingress Gateway & Multiplexer
 *
 * Capabilities:
 * - Simultaneous TLS/HTTPS and HTTP multiplexing on a single port via Layer 4 TCP sniffing
 * - Heuristic real-time IDS for SQLi, XSS, Path Traversal, and RCE attack signatures
 * - Canary honeypot path interception (/.env, /.git, etc.) with automatic 24h SQLite IP quarantine
 * - Authoritative IP stamping (x-verified-ip) to eliminate upstream header spoofing (CWE-290)
 * - Strict Defense STIG Response Headers (CSP, HSTS 2-year preload, Frame-Options DENY)
 */

const fs = require('fs');
const path = require('path');
const net = require('net');
const http = require('http');
const https = require('https');
const os = require('os');
const { execSync } = require('child_process');
const Database = require('better-sqlite3');

const port = parseInt(process.env.PORT, 10) || 3000;
const hostname = process.env.HOSTNAME || '0.0.0.0';
const dbPath = process.env.DATABASE_PATH || path.resolve(process.cwd(), 'security.db');

// 1. Ensure SQLite quarantine table exists
const db = new Database(dbPath);
db.exec(`
  CREATE TABLE IF NOT EXISTS quarantined_ips (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ip_address TEXT UNIQUE NOT NULL,
    reason TEXT NOT NULL,
    violation_count INTEGER DEFAULT 1,
    quarantined_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    pardoned_at INTEGER
  );
`);

function checkQuarantine(ip) {
  try {
    const row = db.prepare('SELECT id, expires_at, pardoned_at FROM quarantined_ips WHERE ip_address = ? LIMIT 1').get(ip);
    if (!row || row.pardoned_at) return false;
    if (row.expires_at && row.expires_at < Date.now()) return false;
    return true;
  } catch {
    return false;
  }
}

function recordQuarantine(ip, reason) {
  try {
    const now = Date.now();
    const expiresAt = now + 24 * 60 * 60 * 1000; // 24 hours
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

// 2. Ensure self-signed TLS certificates exist for local dev / appliances
const CERT_DIR = path.join(__dirname, 'certificates');
const KEY_FILE = path.join(CERT_DIR, 'localhost-key.pem');
const CERT_FILE = path.join(CERT_DIR, 'localhost.pem');

function ensureCertificates() {
  if (fs.existsSync(KEY_FILE) && fs.existsSync(CERT_FILE)) return;
  fs.mkdirSync(CERT_DIR, { recursive: true });
  execSync(
    `openssl req -x509 -newkey rsa:2048 -nodes -sha256 -days 825 -subj "/CN=localhost" -keyout "${KEY_FILE}" -out "${CERT_FILE}"`,
    { stdio: 'ignore' }
  );
}
ensureCertificates();

const httpsOptions = {
  key: fs.readFileSync(KEY_FILE),
  cert: fs.readFileSync(CERT_FILE),
};

// 3. Attack Detection Signatures
const SQLI_REGEX = /(\b(UNION(\s+ALL)?\s+SELECT|SELECT\s+.+\s+FROM|INSERT\s+INTO.+VALUES|DELETE\s+FROM|DROP\s+(TABLE|DATABASE)|ALTER\s+TABLE|WAITFOR\s+DELAY|SLEEP\s*\(|OR\s+['"]?1['"]?\s*=\s*['"]?1|--|\/\*)\b)/i;
const XSS_REGEX = /(<\s*script\b|javascript\s*:|vbscript\s*:|data\s*:\s*text\/html|<\s*iframe\b|on(error|load|click|mouseover)\s*=)/i;
const TRAVERSAL_REGEX = /(\.\.[\/\\]|\/etc\/(passwd|shadow|hosts)|boot\.ini|win\.ini|%2e%2e[\/\\]|\/proc\/self)/i;
const RCE_REGEX = /(\||;|`|\$\()\s*(cat|ls|whoami|id|curl|wget|nc|sh|bash|powershell|cmd|rm\s+-rf)/i;
const HONEY_PATHS = ['/.env', '/.git', '/wp-admin', '/wp-login.php', '/phpmyadmin', '/.aws', '/config.json', '/actuator'];

function dispatchSecureRequest(req, res, proto, upstreamHandler) {
  req.headers['x-forwarded-proto'] = proto;

  // Defense STIG Response Security Headers
  res.setHeader('X-Defense-Level', 'HIGH-ASSURANCE-STIG');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';");
  res.removeHeader('X-Powered-By');

  const clientIp = (req.socket.remoteAddress || '127.0.0.1').replace(/^::ffff:/, '');

  // Authoritative IP Stamping (Strips spoofed user headers)
  req.headers['x-verified-ip'] = clientIp;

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
        res.write(`0x${Math.random().toString(16).slice(2, 10)}\n`);
        if (counter >= 15) {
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
        if (sent >= 25) {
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

  // 1. Check Quarantine - Active Tarpit Defense
  if (clientIp !== '127.0.0.1' && clientIp !== '::1' && checkQuarantine(clientIp)) {
    handleAttackerTarpit(req, res, 'Quarantined IP');
    return;
  }

  // 2. Inspect URL for Honeypot & Attack Signatures
  const rawUrl = decodeURIComponent(req.url || '');
  for (const honey of HONEY_PATHS) {
    if (rawUrl.startsWith(honey) || rawUrl.includes(honey)) {
      if (clientIp !== '127.0.0.1' && clientIp !== '::1') {
        recordQuarantine(clientIp, `Canary Honeypot Tripped: ${honey}`);
      }
      handleInfiniteTarTrap(req, res, `Canary Path ${honey}`);
      return;
    }
  }

  if (SQLI_REGEX.test(rawUrl) || XSS_REGEX.test(rawUrl) || TRAVERSAL_REGEX.test(rawUrl) || RCE_REGEX.test(rawUrl)) {
    if (clientIp !== '127.0.0.1' && clientIp !== '::1') {
      recordQuarantine(clientIp, `Threat Signature Tripped in URL`);
    }
    handleAttackerTarpit(req, res, 'Threat Signature Blocked');
    return;
  }

  // Forward to Application Handler (e.g. Next.js, Express, Fastify)
  if (upstreamHandler) {
    upstreamHandler(req, res);
  } else {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'OK', message: 'Secure Ingress Gateway Active', ip: clientIp, proto }));
  }
}

// 4. Start Multiplexer Gateway
const httpsServer = https.createServer(httpsOptions, (req, res) => dispatchSecureRequest(req, res, 'https'));
const httpServer = http.createServer((req, res) => dispatchSecureRequest(req, res, 'http'));

httpsServer.listen(0, '127.0.0.1', () => {
  const httpsPort = httpsServer.address().port;
  httpServer.listen(0, '127.0.0.1', () => {
    const httpPort = httpServer.address().port;

    const gateway = net.createServer((socket) => {
      socket.once('data', (chunk) => {
        socket.pause();
        const isTls = chunk.length > 0 && chunk[0] === 0x16; // 0x16 TLS ClientHello
        const targetPort = isTls ? httpsPort : httpPort;

        const client = net.connect(targetPort, '127.0.0.1', () => {
          client.write(chunk);
          socket.pipe(client);
          client.pipe(socket);
          socket.resume();
        });

        client.on('error', () => socket.destroy());
        socket.on('error', () => client.destroy());
      });
    });

    gateway.listen(port, hostname, () => {
      console.log(`[GATEWAY] Unified TLS/HTTP Secure Gateway listening on http(s)://${hostname}:${port}`);
    });
  });
});
