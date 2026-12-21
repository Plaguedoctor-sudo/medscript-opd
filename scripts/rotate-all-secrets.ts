import { sqlite } from '../src/db';
import { rotateAllSecrets, validateRotationSecret } from '../src/lib/secret-rotation';
import { currentPhiKeyVersion } from '../src/lib/phi-kms';

const sessionSecret = validateRotationSecret(process.env.NEW_SESSION_SECRET);
const lanSecret = validateRotationSecret(process.env.MEDSCRIPT_LAN_CLUSTER_SECRET_NEXT);
const meshSecret = validateRotationSecret(process.env.MEDSCRIPT_MESH_SECRET_NEXT);

if (sessionSecret === lanSecret || sessionSecret === meshSecret) {
  console.error('ROTATION BLOCKED: session, LAN and mesh secrets must be distinct.');
  process.exit(1);
}

const result = rotateAllSecrets({
  database: sqlite,
  lanClusterSecret: lanSecret,
  meshClusterSecret: meshSecret,
});

console.log('All-secret rotation PASSED');
console.log(`Session tokens issued before ${result.sessionRevocationAt} are revoked.`);
console.log(`LAN cluster secret updated: ${result.lanSecretUpdated}; mesh cluster secret updated: ${result.meshSecretUpdated}.`);
console.log(`Deploy new external session key, LAN/mesh secrets, and PHI key version ${currentPhiKeyVersion()} before restarting.`);
