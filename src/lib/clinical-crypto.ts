/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 * Healthcare Standard Cryptographic Integrity Subsystem
 * Compliant with ABDM, DISHA, HIPAA, and ISO 27799 / ISO 27001
 */

export {
  generateDoctorKeyPair,
  getOrCreateDoctorSigningKeys,
  signDocumentAsymmetric,
  verifyDocumentAsymmetric,
  generateAuthoritativeClinicalSeal,
  verifyAuthoritativeClinicalSeal,
} from './doctor-pki';

export {
  generateLabReportSeal,
  generateEmarDoseSeal,
  generateHandoverSeal,
  verifyPrescriptionSeal,
  runMilitaryFleetIntegritySweep as runClinicalFleetIntegritySweep,
  sealAllUnsealedRecords as sealAllUnsealedClinicalRecords,
  runMilitaryFleetIntegritySweep,
  sealAllUnsealedRecords,
} from './military-crypto';
