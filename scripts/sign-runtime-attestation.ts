import fs from 'fs';
import path from 'path';
import { generateRuntimeAttestationManifest, verifyRuntimeAttestation } from '../src/lib/military-fips';

const report = generateRuntimeAttestationManifest();
if (!verifyRuntimeAttestation(report)) {
  console.error('RUNTIME ATTESTATION SIGNATURE FAILED');
  process.exit(1);
}
if (!report.allIntact) {
  console.error('RUNTIME ATTESTATION INCOMPLETE: critical files missing.');
  process.exit(1);
}
const target = path.resolve(process.env.MEDSCRIPT_ATTESTATION_FILE || 'security/runtime-attestation.json');
fs.writeFileSync(target, `${JSON.stringify(report, null, 2)}\n`, { mode: 0o600 });
console.log(`RUNTIME ATTESTATION SIGNED: ${report.totalFilesAttested} files, root ${report.manifestHash}`);
