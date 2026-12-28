import crypto from 'crypto';
import path from 'path';
import { NextResponse } from 'next/server';
import {
  getLanMirrorConfig,
  checkMtlsAuthentication,
  createReplicationPackage,
  applyReplicationSnapshot,
  loadReplayWindow,
  saveReplayWindow,
  HA_SIGNATURE_HEADER,
} from '@/lib/lan-mirroring';
import { getClientIp, checkFhirQueryRateLimit } from '@/lib/rate-limiter';
import { logAuditEvent } from '@/lib/audit';

async function authorizeSync(request: Request, requireMtls: boolean) {
  const config = getLanMirrorConfig();
  if (config.role === 'STANDALONE' || !config.peerUrl) {
    return { response: NextResponse.json(
      { error: 'LAN_MIRROR_DISABLED', message: 'LAN mirroring is not enabled on this node' },
      { status: 403 }
    ) };
  }
  const clientIp = await getClientIp();
  const rate = checkFhirQueryRateLimit(`lan-sync:${clientIp}`);
  if (!rate.allowed) {
    return { response: NextResponse.json(
      { error: 'RATE_LIMIT_EXCEEDED', message: 'Too many replication requests' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds || 60) } }
    ) };
  }
  const auth = checkMtlsAuthentication(request, config.clusterSecret);
  if (!auth.authenticated) {
    return { response: NextResponse.json(
      { error: 'UNAUTHORIZED', message: 'Cluster authentication required' },
      { status: 401 }
    ) };
  }
  if (requireMtls && !auth.useMtls) {
    return { response: NextResponse.json(
      { error: 'MTLS_REQUIRED', message: 'Full database snapshot export requires verified mTLS' },
      { status: 403 }
    ) };
  }
  return { config, clientIp };
}

export async function GET(request: Request) {
  const auth = await authorizeSync(request, true);
  if (auth.response) return auth.response;
  const { config, clientIp } = auth;

  try {
    const pkg = await createReplicationPackage(config.clusterSecret);
    await logAuditEvent({
      action: 'FHIR_QUERY',
      actorRole: 'SYSTEM',
      details: `LAN mirror snapshot exported to mTLS peer ${clientIp} (seq=${pkg.seq})`,
      status: 'SUCCESS',
      ipAddress: clientIp,
    });

    return new NextResponse(new Uint8Array(pkg.buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/x-sqlite3',
        'Content-Disposition': 'attachment; filename="lan-mirror-sync.db"',
        [HA_SIGNATURE_HEADER]: pkg.signature,
        'x-medscript-ha-hash': pkg.sha256,
        'x-medscript-ha-timestamp': String(pkg.timestamp),
        'x-medscript-ha-seq': String(pkg.seq),
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to generate sync package';
    return NextResponse.json({ error: 'SNAPSHOT_EXPORT_FAILED', message: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await authorizeSync(request, false);
  if (auth.response) return auth.response;
  const { config, clientIp } = auth;

  const signature = request.headers.get(HA_SIGNATURE_HEADER);
  if (!signature) {
    return NextResponse.json(
      { error: 'MISSING_SIGNATURE', message: 'Replication payload is missing HMAC signature' },
      { status: 400 }
    );
  }

  try {
    const arrayBuffer = await request.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Verify the HMAC signature using the cluster secret (includes seq in input)
    // The buffer already has 4-byte seq prepended by createReplicationPackage
    const expectedSig = crypto.createHmac('sha256', config.clusterSecret).update(buffer).digest('hex');
    const bufSig = Buffer.from(signature.trim());
    const bufExpected = Buffer.from(expectedSig);
    const sigMatch = bufSig.length === bufExpected.length && crypto.timingSafeEqual(bufSig, bufExpected);
    if (!sigMatch) {
      return NextResponse.json(
        { error: 'INVALID_SIGNATURE', message: 'Replication signature verification failed' },
        { status: 400 }
      );
    }

    // Verify monotonic sequence number + bounded replay window
    if (buffer.length < 4) {
      return NextResponse.json(
        { error: 'MALFORMED_SNAPSHOT', message: 'Replication payload missing sequence header' },
        { status: 400 }
      );
    }
    const seq = buffer.readUInt32BE(0);
    const replayWindowPath = path.join(process.cwd(), '.secure-channel', 'replay_window.json');
    const state = loadReplayWindow(replayWindowPath);
    if (seq <= state.floor || state.seen.includes(seq)) {
      return NextResponse.json(
        { error: 'REPLAY_ATTACK_DETECTED', message: 'Duplicate or stale sequence number detected' },
        { status: 400 }
      );
    }
    state.seen.push(seq);
    if (seq > state.lastSeq) state.lastSeq = seq;
    if (state.seen.length > 500) {
      const evicted = state.seen.shift();
      if (typeof evicted === 'number' && evicted > state.floor) {
        state.floor = evicted;
      }
    }
    saveReplayWindow(replayWindowPath, state);

    const result = await applyReplicationSnapshot(buffer, signature, config.clusterSecret, clientIp);

    return NextResponse.json({
      success: true,
      message: 'Replication snapshot applied successfully',
      hash: result.hash,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to apply snapshot';
    return NextResponse.json({ error: 'SNAPSHOT_APPLY_FAILED', message: msg }, { status: 500 });
  }
}
