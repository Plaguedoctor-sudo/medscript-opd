import { NextResponse } from 'next/server';
import {
  getLanMirrorConfig,
  verifyClusterToken,
  computeDatabaseHash,
  HA_TOKEN_HEADER,
  checkMtlsAuthentication,
} from '@/lib/lan-mirroring';
import { isLanMirroringEnabled } from '@/lib/feature-gates';
import { validatePeerEndpointUrl } from '@/lib/lan-mirroring';
import type { SecurePayload, parseHandshakeMessage, HandshakeMessageType } from '@/lib/secure-channel';
import type { DeviceIdentity } from '@/lib/secure-channel/device-identity';

export async function GET(request: Request) {
  return handleHeartbeat(request);
}

export async function POST(request: Request) {
  return handleHeartbeat(request);
}

async function handleHeartbeat(request: Request) {
  if (!isLanMirroringEnabled()) {
    return NextResponse.json(
      { error: 'MODULE_DISABLED', message: 'LAN mirroring is disabled by default.' },
      { status: 403 }
    );
  }

  const config = getLanMirrorConfig();

  // mTLS / Secure Channel Authentication
  const mTlsResult = checkMtlsAuthentication(request, config.clusterSecret);
  if (!mTlsResult.authenticated) {
    return NextResponse.json(
      { error: 'UNAUTHORIZED', message: 'Cluster authentication required' },
      { status: 401 }
    );
  }

  // Extract the peer fingerprint for trust decisions and audit logging
  const peerFingerprint = request.headers.get('x-peer-fingerprint') || mTlsResult.clientFingerprint;

  // Defense in depth: validate peer endpoint URL even with mTLS
  if (config.peerUrl) {
    const validation = validatePeerEndpointUrl(config.peerUrl);
    if (!validation.valid) {
      return NextResponse.json(
        { error: 'INVALID_PEER_URL', message: validation.error },
        { status: 400 }
      );
    }
  }

  const dbHash = computeDatabaseHash();

  return NextResponse.json({
    status: 'ONLINE',
    role: config.role,
    nodeName: config.nodeName,
    dbHash,
    uptime: Math.round(process.uptime()),
    timestamp: Date.now(),
    tls: mTlsResult.useMtls ? '1.3-mTLS' : '1.3-PSK',
    peerFingerprint,
  });
}
