/**
 * Clinic-local TLS HTTP client helper.
 * Trusts the clinic's Root CA (`certificates/MedScript-Clinic-Root-CA.crt`) alongside
 * system/Node default CAs without disabling TLS certificate verification, and
 * optionally presents a client mTLS certificate when configured.
 */
import fs from 'fs';
import http from 'http';
import https from 'https';
import path from 'path';
import tls from 'tls';

export interface ClinicFetchResponse {
  ok: boolean;
  status: number;
  statusText: string;
  headers: Headers;
  json: <T = unknown>() => Promise<T>;
  text: () => Promise<string>;
  arrayBuffer: () => Promise<ArrayBuffer>;
}

function loadClinicCaCertificates(): string[] {
  const roots = [...tls.rootCertificates];
  const candidates = [
    process.env.MEDSCRIPT_CLIENT_CA_PATH?.trim(),
    path.join(process.cwd(), 'certificates', 'MedScript-Clinic-Root-CA.crt'),
  ].filter((p): p is string => Boolean(p));

  for (const caPath of candidates) {
    try {
      if (fs.existsSync(caPath)) {
        roots.push(fs.readFileSync(caPath, 'utf8'));
      }
    } catch {}
  }
  return roots;
}

function loadOptionalClientIdentity(): { cert?: Buffer; key?: Buffer } {
  const certPath = process.env.MEDSCRIPT_CLIENT_CERT_PATH?.trim();
  const keyPath = process.env.MEDSCRIPT_CLIENT_KEY_PATH?.trim();
  if (!certPath || !keyPath) return {};
  try {
    if (fs.existsSync(certPath) && fs.existsSync(keyPath)) {
      return {
        cert: fs.readFileSync(certPath),
        key: fs.readFileSync(keyPath),
      };
    }
  } catch {}
  return {};
}

export async function clinicFetch(
  targetUrl: string,
  options: {
    method?: string;
    headers?: Record<string, string>;
    body?: string | Buffer;
    timeoutMs?: number;
    signal?: AbortSignal;
  } = {}
): Promise<ClinicFetchResponse> {
  const parsed = new URL(targetUrl);
  const isHttps = parsed.protocol === 'https:';
  const method = options.method || 'GET';
  const timeoutMs = options.timeoutMs ?? 10000;
  const bodyBuf =
    options.body === undefined
      ? undefined
      : Buffer.isBuffer(options.body)
        ? options.body
        : Buffer.from(options.body, 'utf8');

  const requestHeaders: Record<string, string> = { ...(options.headers || {}) };
  if (bodyBuf && !requestHeaders['Content-Length'] && !requestHeaders['content-length']) {
    requestHeaders['Content-Length'] = String(bodyBuf.length);
  }

  return new Promise<ClinicFetchResponse>((resolve, reject) => {
    const clientIdentity = isHttps ? loadOptionalClientIdentity() : {};
    const transport = isHttps ? https : http;
    const req = transport.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || (isHttps ? 443 : 80),
        path: `${parsed.pathname}${parsed.search}`,
        method,
        headers: requestHeaders,
        timeout: timeoutMs,
        ...(isHttps
          ? {
              ca: loadClinicCaCertificates(),
              rejectUnauthorized: true,
              ...clientIdentity,
            }
          : {}),
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          const raw = Buffer.concat(chunks);
          const responseHeaders = new Headers();
          for (const [key, val] of Object.entries(res.headers)) {
            if (Array.isArray(val)) {
              for (const entry of val) responseHeaders.append(key, entry);
            } else if (val !== undefined) {
              responseHeaders.set(key, val);
            }
          }
          const status = res.statusCode ?? 0;
          resolve({
            ok: status >= 200 && status < 300,
            status,
            statusText: res.statusMessage || '',
            headers: responseHeaders,
            text: async () => raw.toString('utf8'),
            json: async <T = unknown>() => JSON.parse(raw.toString('utf8')) as T,
            arrayBuffer: async () => raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength),
          });
        });
      }
    );

    if (options.signal) {
      if (options.signal.aborted) {
        req.destroy(new Error('Request aborted'));
        return;
      }
      const onAbort = () => req.destroy(new Error('Request aborted'));
      options.signal.addEventListener('abort', onAbort, { once: true });
      req.on('close', () => options.signal?.removeEventListener('abort', onAbort));
    }

    req.on('timeout', () => req.destroy(new Error(`Request timed out after ${timeoutMs}ms`)));
    req.on('error', reject);
    if (bodyBuf) req.write(bodyBuf);
    req.end();
  });
}
