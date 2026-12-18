import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { NextResponse } from 'next/server';
import {
  getLanMirrorConfig,
  verifyClusterToken,
  createReplicationPackage,
  applyReplicationSnapshot,
  HA_TOKEN_HEADER,
  HA_SIGNATURE_HEADER,
} from '@/lib/lan-mirroring';
import { isLanMirroringEnabled } from '@/lib/feature-gates';
import { validatePeerEndpointUrl } from '@/lib/lan-mirroring';
import type { SecurePayload, encryptMessage, decryptMessage } from '@/lib/secure-channel';
import type { DeviceIdentity } from '@/lib/secure-channel/device-identity';

export async function GET(request: Request) {
  const config = getLanMirrorConfig();
  const incomingToken = request.headers.get(HA_TOKEN_HEADER);

  if (!verifyClusterToken(incomingToken, config.clusterSecret)) {
    return NextResponse.json(
      { error: 'INVALID_CLUSTER_TOKEN', message: 'Unauthorized cluster communication attempt' },
      { status: 401 }
    );
  }

  try {
    const pkg = await createReplicationPackage(config.clusterSecret);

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
  const config = getLanMirrorConfig();
  const incomingToken = request.headers.get(HA_TOKEN_HEADER);

  if (!verifyClusterToken(incomingToken, config.clusterSecret)) {
    return NextResponse.json(
      { error: 'INVALID_CLUSTER_TOKEN', message: 'Unauthorized cluster communication attempt' },
      { status: 401 }
    );
  }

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

    // Verify sequence number for replay protection
    const seq = buffer.readUInt32BE(0);
    const replayWindowPath = path.join(process.cwd(), '.secure-channel', 'replay_window.json');
    let replayWindow: number[] = [0];
    try {
      if (fs.existsSync(replayWindowPath)) {
        const stored = JSON.parse(fs.readFileSync(replayWindowPath, 'utf8'));
        replayWindow = stored.slice(-100);
      }
    } catch {
      // 
    }
    if (replayWindow.includes(seq)) {
      return NextResponse.json(
        { error: 'REPLAY_ATTACK_DETECTED', message: 'Duplicate sequence number detected' },
        { status: 400 }
      );
    }
    // Add to window and persist
    replayWindow.push(seq);
    if (replayWindow.length > 100) {
      replayWindow = replayWindow.slice(-100);
    }
    try {
      fs.writeFileSync(replayWindowPath, JSON.stringify(replayWindow), { mode: 0o600 });
    } catch {
      // Ignore persistence errors
    }

    const verifiedIp = request.headers.get('x-medscript-verified-ip');
    const clientIp = verifiedIp?.trim() || 'LAN_PEER';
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
