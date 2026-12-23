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
const { spawnSync } = require('child_process');

// Auto-switch to bundled Node 20 LTS if system Node is older (<20.9.0)
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 20 || (major === 20 && minor < 9)) {
  const localNode = path.join(__dirname, 'runtime', 'node', 'bin', 'node');
  if (fs.existsSync(localNode)) {
    const runtimeBin = path.dirname(localNode);
    const result = spawnSync(localNode, [__filename, ...process.argv.slice(2)], {
      stdio: 'inherit',
      env: { ...process.env, PATH: `${runtimeBin}:${process.env.PATH || ''}` },
    });
    process.exit(result.status ?? 0);
  }
}

const net = require('net');
const http = require('http');
const https = require('https');
const os = require('os');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const next = require('next');

// SEC-06: Shared Gateway Secret for HMAC-verified IP headers (CWE-290)
// Persisted outside SQLite so HMAC-signed IP headers survive service restarts.
if (!process.env.INTERNAL_GATEWAY_SECRET) {
  const gatewaySecretPath = path.resolve(
    process.env.MEDSCRIPT_GATEWAY_SECRET_PATH || path.join(__dirname, 'security/gateway-secret')
  );
  if (!gatewaySecretPath.startsWith(path.join(__dirname, 'security') + path.sep)) {
    console.error('[SECURITY] MEDSCRIPT_GATEWAY_SECRET_PATH must resolve inside the security directory.');
    process.exit(1);
  }
  if (fs.existsSync(gatewaySecretPath)) {
    process.env.INTERNAL_GATEWAY_SECRET = fs.readFileSync(gatewaySecretPath, 'utf8').trim();
  } else {
    process.env.INTERNAL_GATEWAY_SECRET = crypto.randomBytes(32).toString('hex');
    fs.mkdirSync(path.dirname(gatewaySecretPath), { recursive: true, mode: 0o700 });
    fs.writeFileSync(gatewaySecretPath, process.env.INTERNAL_GATEWAY_SECRET, { mode: 0o600 });
  }
  if (process.env.INTERNAL_GATEWAY_SECRET.length < 32) {
    console.error('[SECURITY] Persisted gateway secret is missing or too short.');
    process.exit(1);
  }
}
const GATEWAY_INTERNAL_SECRET = process.env.INTERNAL_GATEWAY_SECRET;

function signGatewayIp(ip) {
  return crypto.createHmac('sha256', GATEWAY_INTERNAL_SECRET).update(`gateway:${ip}`).digest('hex');
}

function signGatewayMtls(ip, fingerprint) {
  return crypto.createHmac('sha256', GATEWAY_INTERNAL_SECRET).update(`mtls:${ip}:${fingerprint}`).digest('hex');
}

const TRUSTED_PROXY_IPS = new Set(
  (process.env.MEDSCRIPT_TRUSTED_PROXIES || '')
    .split(',')
    .map((s) => s.trim().replace(/^::ffff:/, ''))
    .filter(Boolean)
);

const dev = process.env.NODE_ENV !== 'production';
const hostname = process.env.HOSTNAME || '0.0.0.0';
const port = parseInt(process.env.PORT, 10) || 3000;

const CERT_DIR = path.join(__dirname, 'certificates');
const KEY_FILE = process.env.SSL_KEY_PATH || path.join(CERT_DIR, 'localhost-key.pem');
const CERT_FILE = process.env.SSL_CERT_PATH || path.join(CERT_DIR, 'localhost.pem');

// 1. Ensure SSL certificates exist; auto-generate if missing
function ensureCertificates() {
  const publicDir = path.join(__dirname, 'public');
  const publicCaFile = path.join(publicDir, 'MedScript-Clinic-Root-CA.crt');
  const certDirCaFile = path.join(CERT_DIR, 'MedScript-Clinic-Root-CA.crt');

  try {
    if (fs.existsSync(certDirCaFile) && !fs.existsSync(publicCaFile)) {
      fs.mkdirSync(publicDir, { recursive: true });
      fs.copyFileSync(certDirCaFile, publicCaFile);
      fs.chmodSync(publicCaFile, 0o644);
    }
  } catch {}

  if (fs.existsSync(KEY_FILE) && fs.existsSync(CERT_FILE)) {
    return;
  }

  console.log('[HTTPS] SSL certificates not found. Generating self-signed clinic certificates...');
  const scriptPath = path.join(__dirname, 'scripts', 'generate-ssl.sh');
  if (fs.existsSync(scriptPath)) {
    try {
      execFileSync('bash', [scriptPath], { stdio: 'inherit' });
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
  execFileSync(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-sha256',
      '-days',
      '825',
      '-subj',
      '/CN=localhost/O=MedScript OPD Clinic',
      '-addext',
      `subjectAltName=${san}`,
      '-keyout',
      KEY_FILE,
      '-out',
      CERT_FILE,
    ],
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

// Optional mutual TLS: when a client CA is configured, LAN clients must present
// a certificate signed by that CA before any request reaches the application.
if (process.env.MEDSCRIPT_CLIENT_CA_PATH) {
  httpsOptions.ca = fs.readFileSync(process.env.MEDSCRIPT_CLIENT_CA_PATH);
  httpsOptions.requestCert = true;
  httpsOptions.rejectUnauthorized = true;
}

const Database = require('better-sqlite3');
const dbPath = process.env.DATABASE_PATH || path.resolve(process.cwd(), 'sqlite.db');

let sentinelDb = null;
function getSentinelDb() {
  if (!sentinelDb) {
    try {
      sentinelDb = new Database(dbPath, { readonly: false, timeout: 5000 });
      sentinelDb.pragma('journal_mode = WAL');
      sentinelDb.pragma('secure_delete = ON');

      // Enforce strict POSIX file permissions (chmod 600 on DB & Edge Compartment, 700 on backups)
      try {
        if (fs.existsSync(dbPath)) fs.chmodSync(dbPath, 0o600);
        if (fs.existsSync(`${dbPath}-wal`)) fs.chmodSync(`${dbPath}-wal`, 0o600);
        if (fs.existsSync(`${dbPath}-shm`)) fs.chmodSync(`${dbPath}-shm`, 0o600);

        const edgeDbPath = process.env.EDGE_DATABASE_PATH || path.resolve(process.cwd(), 'edge-devices.db');
        if (fs.existsSync(edgeDbPath)) fs.chmodSync(edgeDbPath, 0o600);
        if (fs.existsSync(`${edgeDbPath}-wal`)) fs.chmodSync(`${edgeDbPath}-wal`, 0o600);
        if (fs.existsSync(`${edgeDbPath}-shm`)) fs.chmodSync(`${edgeDbPath}-shm`, 0o600);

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

// Intrusion Signatures (Path Traversal, System Command Injection, Canary Tripwires)
// Note: SQLi and XSS protection is authoritatively enforced via Drizzle ORM parameterized queries
// and React JSX escaping to eliminate ReDoS overhead and eliminate false positives on clinical notes.
const TRAVERSAL_REGEX = /(\.\.[\/\\]|\/etc\/(passwd|shadow|hosts)|boot\.ini|win\.ini|%2e%2e[\/\\]|\/proc\/self)/i;
const RCE_REGEX = /(\||;|`|\$\()\s*(cat|ls|whoami|id|curl|wget|nc|sh|bash|powershell|cmd|rm\s+-rf)/i;
const APT_C2_REGEX = /(\b(\/activity|\/submit\.php\?id=|\/j\.ad|\/pixel|\/ca|\/a|\/dpixel|\/text\/beacon|cs_beacon|stager_payload|meterpreter|\/dev\/tcp\/\d|socat\s+exec:|nc(\.traditional)?\s+-[el]|bash\s+-i\s+>&|mkfifo\s+\/tmp\/)\b)/i;
const MEMORY_EXTRACTION_REGEX = /(\/proc\/(self|\d+)\/(mem|maps|environ|kcore)|procdump|gcore|mimikatz|lsass(\.dmp)?|\/etc\/ld\.so\.preload)/i;
const HONEY_PATHS = ['/.env', '/.git', '/wp-admin', '/wp-login.php', '/phpmyadmin', '/.aws', '/config.json', '/actuator', '/admin_debug_override'];

const gatewayPeerMap = new Map();

function getClientIp(req) {
  // 1. Check if the connection arrived via the front-facing TCP gateway multiplexer
  const peerFromGateway = req.socket && req.socket.remotePort ? gatewayPeerMap.get(req.socket.remotePort) : null;
  const directRemote = (req.socket && req.socket.remoteAddress ? req.socket.remoteAddress : '').replace(/^::ffff:/, '');
  const authoritativePeer = peerFromGateway || directRemote || '127.0.0.1';

  // Only trust forwarded IP headers when the TCP peer is an explicitly configured trusted reverse proxy.
  if (TRUSTED_PROXY_IPS.has(authoritativePeer)) {
    const realIp = (req.headers['x-real-ip'] || '').replace(/^::ffff:/, '').trim();
    if (realIp) {
      return realIp;
    }
    const forwarded = req.headers['x-forwarded-for'];
    if (forwarded) {
      const ips = forwarded.split(',').map((s) => s.trim().replace(/^::ffff:/, '')).filter(Boolean);
      if (ips.length > 0) {
        return ips[ips.length - 1];
      }
    }
  }

  return authoritativePeer;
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
  console.warn('[DEFENSE] Attacker tarpit engaged:', logReason, req.socket.remoteAddress);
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
  console.warn('[DEFENSE] Infinite tar trap engaged:', logReason, req.socket.remoteAddress);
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

function stripUntrustedGatewayHeaders(req) {
  delete req.headers['x-tls-established'];
  delete req.headers['x-medscript-tls-verified'];
  delete req.headers['x-medscript-client-cert-fp'];
  delete req.headers['x-medscript-tls-sig'];
  delete req.headers['x-medscript-verified-ip'];
  delete req.headers['x-medscript-gateway-sig'];
}

function attachVerifiedGatewayHeaders(req, cleanIp, proto) {
  req.headers['x-real-ip'] = cleanIp;
  req.headers['x-medscript-verified-ip'] = cleanIp;
  req.headers['x-medscript-gateway-sig'] = signGatewayIp(cleanIp);

  if (
    proto === 'https' &&
    process.env.MEDSCRIPT_CLIENT_CA_PATH &&
    req.socket &&
    req.socket.authorized === true &&
    typeof req.socket.getPeerCertificate === 'function'
  ) {
    try {
      const cert = req.socket.getPeerCertificate(false);
      const fp = (cert && cert.fingerprint256 ? cert.fingerprint256 : '').replace(/:/g, '').toLowerCase();
      if (fp) {
        req.headers['x-medscript-tls-verified'] = 'true';
        req.headers['x-medscript-client-cert-fp'] = fp;
        req.headers['x-medscript-tls-sig'] = signGatewayMtls(cleanIp, fp);
      }
    } catch {}
  }
}

function isCitadelBlocked(cleanIp) {
  if (cleanIp === '127.0.0.1' || cleanIp === '::1' || cleanIp === 'localhost') return false;
  try {
    const citadel = getSentinelDb()
      ?.prepare('SELECT citadel_active FROM clinic_settings WHERE id = 1')
      .get();
    return Boolean(citadel?.citadel_active);
  } catch {
    return false;
  }
}

function dispatchSecureRequest(req, res, proto) {
  req.headers['x-forwarded-proto'] = proto;
  stripUntrustedGatewayHeaders(req);

  // 1. Mandatory Healthcare Security & PHI Protection Headers
  res.setHeader('X-Classification', 'RESTRICTED-HEALTHCARE-PHI');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), vr=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  // Strict-Transport-Security (HSTS) Defense (NIST SP 800-52 / OWASP A02:2021):
  // Development-only loopback disables HSTS to avoid browser lockouts from dynamic dev certificates.
  // Production enforces 1-year HSTS on every host, including loopback, to neutralize SSL-stripping (CWE-319).
  if (process.env.NODE_ENV === 'production' || process.env.ENABLE_HSTS === 'true') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  } else {
    res.setHeader('Strict-Transport-Security', 'max-age=0');
  }
  res.removeHeader('X-Powered-By');
  res.setHeader('Server', 'MedScript-Healthcare-Gateway');

  const clientIp = getClientIp(req);
  const cleanIp = clientIp.replace(/^::ffff:/, '');

  // Strip or sanitize user-supplied IP headers to prevent upstream spoofing in Next.js (CWE-290)
  attachVerifiedGatewayHeaders(req, cleanIp, proto);

  // Citadel mode: sever non-loopback access while the appliance is isolated.
  if (isCitadelBlocked(cleanIp)) {
    handleAttackerTarpit(req, res, 'Citadel isolation active');
    return;
  }

  // 2. Check if IP is currently quarantined - Active Tarpit Defense
  // Loopback sources are contained too; quarantine expires after 24h and can be pardoned by an admin.
  if (checkQuarantine(cleanIp)) {
    handleAttackerTarpit(req, res, 'Quarantined IP Attempted Connection');
    return;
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

  // Check path traversal & high-confidence reconnaissance paths -> Immediate Tarpit + Quarantine
  if (
    TRAVERSAL_REGEX.test(decodedUrl) ||
    RCE_REGEX.test(decodedUrl) ||
    APT_C2_REGEX.test(decodedUrl) ||
    MEMORY_EXTRACTION_REGEX.test(decodedUrl)
  ) {
    if (cleanIp !== '127.0.0.1' && cleanIp !== '::1') {
      recordQuarantine(cleanIp, `Perimeter IDS: Exploit / Traversal Signature Detected in URL "${decodedUrl.slice(0, 50)}"`);
    }
    handleAttackerTarpit(req, res, `Perimeter Exploit Payload`);
    return;
  }

  // 4. LAN TLS Enforcement & HTTPS Upgrade:
  // Loopback (127.0.0.1 / ::1 / localhost) is permitted plain HTTP to allow local terminal/browser workflows without cert roadblocks.
  // External LAN clients (e.g. tablet, nurse station over Wi-Fi) MUST use TLS to prevent passive network eavesdropping on PHI.
  // Exception: Allow Root CA certificate download & onboarding paths over plain HTTP.
  function redirectToHttpsIfNeeded() {
    const isSslOnboarding =
      decodedUrl.startsWith('/api/ssl/download-ca') ||
      decodedUrl.startsWith('/trust') ||
      decodedUrl.endsWith('.crt') ||
      decodedUrl.endsWith('.bat') ||
      decodedUrl.endsWith('.sh') ||
      decodedUrl.startsWith('/_next/static');
    if (isSslOnboarding) return false;

    const fallbackLocalIp =
      req.socket && req.socket.localAddress
        ? req.socket.localAddress.replace(/^::ffff:/, '')
        : 'localhost';
    const fallbackHost = `${fallbackLocalIp.includes(':') ? 'localhost' : fallbackLocalIp}:${port}`;
    const rawHost = (req.headers.host || '').trim();
    const hostOnly = rawHost.replace(/:\d+$/, '').toLowerCase();
    const isAllowedRedirectHost =
      /^[a-z0-9.\-:\[\]]+$/i.test(rawHost) &&
      (hostOnly === 'localhost' ||
        hostOnly === '127.0.0.1' ||
        hostOnly === '[::1]' ||
        hostOnly === fallbackLocalIp.toLowerCase() ||
        hostOnly.endsWith('.local') ||
        /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)\d+/.test(hostOnly));
    const safeHost = isAllowedRedirectHost ? rawHost : fallbackHost;
    const safePath = '/' + rawUrl.replace(/^\/+/, '');
    const targetUrl = `https://${safeHost}${safePath}`;
    res.writeHead(307, {
      Location: targetUrl,
      'Content-Type': 'text/plain',
      Connection: 'close',
    });
    res.end(`Redirecting to secure TLS endpoint: ${targetUrl}`);
    return true;
  }

  const isLoopback = cleanIp === '127.0.0.1' || cleanIp === '::1' || cleanIp === 'localhost';
  const isHttpsEnforced = process.env.DISABLE_HTTPS !== 'true';

  if (proto === 'http' && !isLoopback) {
    if (redirectToHttpsIfNeeded()) return;
  } else if (proto === 'http' && isHttpsEnforced) {
    if (redirectToHttpsIfNeeded()) return;
  }

  // 5. Pass clean request to Next.js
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
    // Slowloris & Slow HTTP Header Starvation Defense (CWE-400 / DISA STIG)
    httpsServer.requestTimeout = 15000;
    httpsServer.headersTimeout = 20000;
    httpsServer.keepAliveTimeout = 5000;

    // Internal HTTP Server: Directly serves plain HTTP requests (no SSL/HSTS roadblocks)
    const httpServer = http.createServer((req, res) => {
      dispatchSecureRequest(req, res, 'http');
    });
    httpServer.requestTimeout = 15000;
    httpServer.headersTimeout = 20000;
    httpServer.keepAliveTimeout = 5000;

    // WebSocket / HMR Upgrade Handler for Next.js (enforces quarantine, Citadel, HTTPS & header sanitization)
    const handleUpgrade = typeof app.getUpgradeHandler === 'function' ? app.getUpgradeHandler() : null;
    function dispatchSecureUpgrade(req, socket, head, proto) {
      stripUntrustedGatewayHeaders(req);
      const cleanIp = getClientIp(req).replace(/^::ffff:/, '');
      attachVerifiedGatewayHeaders(req, cleanIp, proto);

      const isLoopback = cleanIp === '127.0.0.1' || cleanIp === '::1' || cleanIp === 'localhost';
      const isHttpsEnforced = process.env.DISABLE_HTTPS !== 'true';
      if (isCitadelBlocked(cleanIp) || checkQuarantine(cleanIp) || (proto === 'http' && (!isLoopback || isHttpsEnforced))) {
        try {
          socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
        } catch {}
        socket.destroy();
        return;
      }
      if (handleUpgrade) {
        handleUpgrade(req, socket, head);
      } else {
        socket.destroy();
      }
    }
    httpServer.on('upgrade', (req, socket, head) => {
      dispatchSecureUpgrade(req, socket, head, 'http');
    });
    httpsServer.on('upgrade', (req, socket, head) => {
      dispatchSecureUpgrade(req, socket, head, 'https');
    });

    // Bind internal listeners to random loopback ports
    httpsServer.listen(0, '127.0.0.1', () => {
      const httpsPort = httpsServer.address().port;

      httpServer.listen(0, '127.0.0.1', () => {
        const httpPort = httpServer.address().port;

        // Front-Facing TCP Multiplexer Gateway on configured port
        const gateway = net.createServer((socket) => {
          const peerAddress = (socket.remoteAddress || '127.0.0.1').replace(/^::ffff:/, '');

          // Slowloris & Idle Socket Starvation Defense (CWE-400):
          // Enforce a strict 20s handshake / data timeout on inbound TCP sockets
          socket.setTimeout(20000);
          socket.on('timeout', () => {
            try {
              socket.destroy();
            } catch {}
          });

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

        const bindHost = (!process.env.HOSTNAME || hostname === '0.0.0.0') ? '::' : hostname;

        const onListening = () => {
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
          console.log('       MEDSCRIPT OPD - SOVEREIGN HTTPS-ONLY GATEWAY ACTIVE       ');
          console.log('=================================================================');
          console.log(` • Secure TLS Endpoint:       https://localhost:${port}`);
          lanIps.forEach((ip) => {
            console.log(` • Multi-Device / Tablet LAN: https://${ip}:${port}`);
          });
          console.log(' • Protocol Security:         HTTPS enforced (HTTP redirects to HTTPS unless DISABLE_HTTPS=true)');
          console.log(` • Trust SSL Onboarding Guide: https://localhost:${port}/trust`);
          console.log(` • Download Root CA (.crt):   https://localhost:${port}/api/ssl/download-ca`);
          console.log('=================================================================');
          console.log('');
        };

        gateway.once('error', (err) => {
          if ((err.code === 'EAFNOSUPPORT' || err.code === 'EINVAL')) {
            console.warn('[HTTPS] IPv6 dual-stack not supported, falling back to 0.0.0.0');
            gateway.listen(port, '0.0.0.0', onListening);
          } else {
            console.error('[HTTPS] Gateway listen error:', err);
          }
        });

        try {
          gateway.listen({ port, host: bindHost, ipv6Only: false }, onListening);
        } catch {
          gateway.listen(port, '0.0.0.0', onListening);
        }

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
