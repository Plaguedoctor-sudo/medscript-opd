#!/usr/bin/env node
/**
 * MedScript OPD - Fleet Cryptographic Integrity Verification CLI
 * Audits HMAC-SHA256 digital seals across all clinical tables (Prescriptions, Labs, eMAR, Handovers, Certificates, Audit Chain).
 * Standards: NIST SP 800-53 Rev 5 (SI-7 Software, Firmware, and Information Integrity), FIPS 140-3
 */

const { runMilitaryFleetIntegritySweep } = require('../src/lib/military-crypto');

async function main() {
  console.log('=================================================================');
  console.log('   MEDSCRIPT OPD - CLINICAL FLEET CRYPTOGRAPHIC INTEGRITY CHECK  ');
  console.log('=================================================================');
  console.log(`Timestamp: ${new Date().toISOString()}`);
  console.log('');

  try {
    const report = await runMilitaryFleetIntegritySweep();

    report.sections.forEach((s) => {
      const statusIcon = s.tamperedCount === 0 ? '✓' : '✗';
      const label = s.artifactType.padEnd(22, ' ');
      console.log(` ${statusIcon} ${label} ${s.totalChecked.toString().padStart(5, ' ')} checked | ${s.validCount} valid | ${s.tamperedCount} tampered`);
      if (s.tamperedRecords && s.tamperedRecords.length > 0) {
        s.tamperedRecords.forEach((r) => {
          console.error(`     ! Compromised: ${r.identifier} - ${r.reason}`);
        });
      }
    });

    console.log('');
    console.log('=================================================================');
    if (report.overallIntact && report.totalTamperedCount === 0) {
      console.log(`[PASS] Fleet integrity 100% verified. ${report.totalArtifactsChecked} artifacts verified with 0 anomalies.`);
      console.log(`Chain Root Hash: ${report.chainRootHash}`);
      console.log('=================================================================');
      process.exit(0);
    } else {
      console.error(`[CRITICAL ALERT] Integrity check FAILED: ${report.totalTamperedCount} tampered/compromised artifacts detected!`);
      console.log('=================================================================');
      process.exit(2);
    }
  } catch (err) {
    console.error('[FATAL] Failed to execute fleet integrity sweep:', err);
    process.exit(1);
  }
}

main();
