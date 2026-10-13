# Secure Starter Architecture (`packages/secure-starter`)

> **High-Assurance, Defense-STIG & OWASP ASVS Level 3 Modular Security Architecture Starter Kit**
> Extracted from the production-hardened MedScript OPD clinical defense system.

---

## 🏛️ Security Architecture Overview

This package provides a turn-key security backbone designed for mission-critical web applications requiring military/banking-grade threat immunity.

### 🛡️ Core Defensive Layers Included

| Module | Defense Class | Primary Standard | Key Features |
| :--- | :--- | :--- | :--- |
| **`server.js`** | Layer 4/7 Gateway & IDS | DISA STIG / MITRE ATT&CK | TCP TLS/HTTP stream multiplexing, L7 heuristic signature inspection (SQLi, XSS, RCE, traversal), canary/honeynet traps, automatic 24-hr IP quarantine. |
| **`src/lib/auth.ts`** | Identity & Session | NIST SP 800-63B AAL3 | Scrypt KDF (`N=32768, r=8, p=1`), constant-time safe comparisons, dual-factor TOTP MFA, crypto-random HMAC-SHA256 session seals. |
| **`src/lib/crypto-storage.ts`** | Cryptographic Storage | NIST SP 800-88 / FIPS 140-3 | AES-256-GCM AEAD encryption at rest, scrypt key derivation, physical RAM zeroization (`crypto.randomFillSync` + 0x00 wipe). |
| **`src/lib/rate-limiter.ts`** | Anti-Bruteforce & Anti-DDoS | MITRE T1110 / T1499 | Dual-keyed sliding window rate limiter (client IP + target account credential keying), dynamic backoff retry delays. |
| **`src/lib/digital-seals.ts`** | Cryptographic Document Integrity | RFC 2104 / Non-Repudiation | Canonical JSON key serialization, deterministic HMAC-SHA256 tamper-evident digital seals. |
| **`src/lib/role-scope.ts`** | Access Control (RBAC/ABAC) | NIST RBAC / Principle of Least Privilege | Declarative role-permission matrix, zero-trust server-side privilege evaluation. |
| **`src/lib/audit-worm.ts`** | Audit Ledger (Tamper-Evident) | Common Criteria FAU_GEN | Write-Once-Read-Many (WORM) SQLite triggers, cryptographic SHA-256 hash chains, append-only security logs. |
| **`src/lib/networking-ssrf.ts`** | Network Egress Guard | CWE-918 SSRF Prevention | Loopback (`127.0.0.1`, `::1`), link-local, cloud metadata (`169.254.169.254`), and private RFC 1918 range egress filtering. |
| **`src/lib/decoy-engine.ts`** | Active Deception & Honeytokens | MITRE Engage / D3FEND | Honeytokens, canary credentials, tripwire paths that trigger automated hostile IP quarantine. |

---

## 🚀 Quickstart & Integration

### 1. Installation
Drop `packages/secure-starter` into your repository or link it:
```bash
cd packages/secure-starter
npm install
```

### 2. Required Environment Variables
Create a `.env.local` or configure in your deployment environment:
```env
# Cryptographic Master Secrets (Minimum 64 Hex Chars / 32 Random Bytes)
SESSION_SECRET="e9b27a08f5d023b8893c761e0bb569f1adbc389c2fa7c865fbfba05994f87a6d"
APP_STORAGE_ENCRYPTION_KEY="f192b0a345c84d72863920be357e930472bb5821c97a7d45e03b29c994821a3e"
DIGITAL_SEAL_SECRET="382f6e91b5821a00947ba92648d88e00192eab37bc7d2948ff8a1726a8d712e0"

# Gateway Network Configuration
PORT=3000
HOSTNAME="0.0.0.0"
DATABASE_PATH="./sqlite.db"
```

### 3. Usage Examples

#### A. Secure Authentication & Credential Storage
```typescript
import { hashPassword, verifyPassword, issueSessionToken, parseSessionToken } from './src/lib/auth';

// Register User
const { hash, salt } = await hashPassword('Doctor#UltraSecure2026!');

// Authenticate User
const isValid = await verifyPassword('Doctor#UltraSecure2026!', hash, salt);

// Issue Tamper-Evident Session Cookie
const token = issueSessionToken({
  userId: 'usr_4492',
  username: 'dr_sarah',
  role: 'doctor'
});

// Authorize Incoming Request
const session = parseSessionToken(token);
if (!session.valid) {
  throw new Error('Unauthorized');
}
```

#### B. Cryptographic Storage & Physical Zeroization
```typescript
import { encryptSensitiveData, decryptSensitiveData, zeroizeBuffer } from './src/lib/crypto-storage';

// Encrypt PII / PHI at rest
const encryptedPayload = encryptSensitiveData(JSON.stringify({
  aadhaarOrSsn: '9823-4411-2091',
  diagnosis: 'Acute Myocardial Infarction'
}));

// Decrypt when authorized
const rawPlaintext = decryptSensitiveData(encryptedPayload);

// Physical RAM Zeroization of sensitive key buffers
const keyBuf = Buffer.from('temporary-transient-secret-key');
zeroizeBuffer(keyBuf); // Flushes with random bytes then zeros
```

#### C. Dual-Keyed Rate Limiting
```typescript
import { checkDualKeyedRateLimit, recordDualKeyedAttempt } from './src/lib/rate-limiter';

const clientIp = req.headers['x-medscript-verified-ip'];
const targetUser = req.body.username;

const status = checkDualKeyedRateLimit(clientIp, targetUser);
if (!status.allowed) {
  res.status(429).json({ error: 'Too many attempts. Account locked.', retryAfter: status.retryAfterSeconds });
  return;
}

recordDualKeyedAttempt(clientIp, targetUser);
```

#### D. Outbound Webhook SSRF Validation
```typescript
import { validateOutboundUrl } from './src/lib/networking-ssrf';

const userEnteredWebhook = 'https://api.hospital-partner.org/v1/notify';

// Automatically blocks localhost, 127.0.0.1, 169.254.169.254, RFC 1918 private IPs
const validation = validateOutboundUrl(userEnteredWebhook);
if (!validation.allowed) {
  throw new Error(`SSRF Blocked: ${validation.reason}`);
}
```

---

## 🔒 Compliance & Standards Alignment
- **DISA STIG (Security Technical Implementation Guides)**: Automated L7 sanitization, session seals, quarantine.
- **NIST SP 800-88 Rev. 1**: Cryptographic zeroization of volatile cryptographic memories.
- **OWASP ASVS Level 3**: Highest verification requirement level for defense, banking, and healthcare.
- **RFC 2104 / RFC 6238**: Deterministic HMAC seals and TOTP MFA verification.
