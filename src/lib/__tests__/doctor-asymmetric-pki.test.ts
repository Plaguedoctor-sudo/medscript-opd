/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 * Asymmetric Doctor Public Key Infrastructure & Statutory Non-Repudiation Test Suite.
 * Standards: IT Act 2000 Section 3, BSA 2023 Section 65B, FIPS 186-5 (ECDSA P-256).
 */

import { describe, it, expect } from 'vitest';
import crypto from 'crypto';
import {
  generateDoctorKeyPair,
  getOrCreateDoctorSigningKeys,
  signDocumentAsymmetric,
  verifyDocumentAsymmetric,
  generateAuthoritativeClinicalSeal,
  verifyAuthoritativeClinicalSeal,
} from '@/lib/doctor-pki';
import {
  generatePrescriptionSignature,
  verifyPrescriptionIntegrity,
  generateAuthoritativePrescriptionSeal,
} from '@/lib/prescription-security';

describe('Doctor Asymmetric PKI & Legal Non-Repudiation Subsystem (ECDSA P-256)', () => {
  describe('ECDSA Keypair Generation & Hardware Fingerprinting', () => {
    it('generates valid NIST P-256 (prime256v1) keypair with SPKI and PKCS8 encoding', () => {
      const pair = generateDoctorKeyPair();

      expect(pair.algorithm).toBe('ECDSA-P256');
      expect(pair.publicKeyPem).toContain('-----BEGIN PUBLIC KEY-----');
      expect(pair.privateKeyPem).toContain('-----BEGIN PRIVATE KEY-----');
      expect(pair.fingerprintSha256).toBeDefined();
      expect(pair.fingerprintSha256.length).toBe(16);
    });

    it('provisions, encrypts, and retrieves persistent doctor signing keys', () => {
      const testDoctorId = 99881;
      const keys = getOrCreateDoctorSigningKeys(testDoctorId, 'MCI-STATE-99881');

      expect(keys.publicKeyPem).toContain('-----BEGIN PUBLIC KEY-----');
      expect(keys.privateKeyPem).toContain('-----BEGIN PRIVATE KEY-----');
      expect(keys.fingerprintSha256).toBeDefined();

      // Second retrieval should fetch and decrypt the same key
      const keys2 = getOrCreateDoctorSigningKeys(testDoctorId, 'MCI-STATE-99881');
      expect(keys2.publicKeyPem).toBe(keys.publicKeyPem);
      expect(keys2.fingerprintSha256).toBe(keys.fingerprintSha256);
    });
  });

  describe('Asymmetric Document Signing & Tamper Detection', () => {
    it('signs clinical canonical payload and verifies with author doctor public key', () => {
      const doc = generateDoctorKeyPair();
      const payload = 'RX:101||PT:501||DOC:MCI-12345||MEDS:Amoxicillin 500mg TDS 5d||TS:2026-11-12T10:00:00.000Z';

      const signature = signDocumentAsymmetric(payload, doc.privateKeyPem);
      expect(signature).toBeDefined();
      expect(signature.length).toBeGreaterThan(64); // DER hex signature

      const isValid = verifyDocumentAsymmetric(payload, signature, doc.publicKeyPem);
      expect(isValid).toBe(true);
    });

    it('rejects signature if document payload is tampered in transit', () => {
      const doc = generateDoctorKeyPair();
      const payload = 'RX:101||PT:501||MEDS:Amoxicillin 500mg TDS 5d';
      const tampered = 'RX:101||PT:501||MEDS:Fentanyl 100mcg IV STAT';

      const signature = signDocumentAsymmetric(payload, doc.privateKeyPem);
      const isValid = verifyDocumentAsymmetric(tampered, signature, doc.publicKeyPem);
      expect(isValid).toBe(false);
    });

    it('rejects signature if verified against a different doctor public key (attribution protection)', () => {
      const doctorA = generateDoctorKeyPair();
      const doctorB = generateDoctorKeyPair();
      const payload = 'DISCHARGE_SUMMARY:901||DIAGNOSIS:Acute Appendicitis';

      const signatureA = signDocumentAsymmetric(payload, doctorA.privateKeyPem);
      const verifiedWithB = verifyDocumentAsymmetric(payload, signatureA, doctorB.publicKeyPem);
      expect(verifiedWithB).toBe(false);
    });
  });

  describe('Hybrid Authoritative Clinical Seals & Backward Compatibility', () => {
    it('generates hybrid authoritative seal with ecdsa:v1 prefix and dual verification', () => {
      const payload = 'CERTIFICATE:881||PATIENT:771||FIT_TO_RESUME:2026-11-15';
      const doctorId = 99882;
      const doctorReg = 'MCI-STATE-99882';

      const sealResult = generateAuthoritativeClinicalSeal(payload, doctorId, doctorReg);
      expect(sealResult.algorithm).toBe('ECDSA-P256-SHA256');
      expect(sealResult.seal.startsWith('ecdsa:v3:')).toBe(true);

      const verification = verifyAuthoritativeClinicalSeal(payload, sealResult.seal);
      expect(verification.valid).toBe(true);
      expect(verification.isAsymmetric).toBe(true);
    });

    it('binds the seal to the issuing doctor and rejects another doctor', () => {
      const payload = 'RX:9001||PT:7001||MEDS:Paracetamol';
      const doctorA = 99885;
      const doctorB = 99886;
      const sealResult = generateAuthoritativeClinicalSeal(payload, doctorA, 'MCI-A-99885');

      expect(sealResult.seal).toMatch(/^ecdsa:v3:99885:[a-f0-9]{16}:/);
      expect(verifyAuthoritativeClinicalSeal(payload, sealResult.seal, null, doctorA).valid).toBe(true);
      expect(verifyAuthoritativeClinicalSeal(payload, sealResult.seal, null, doctorB).valid).toBe(false);
      expect(verifyAuthoritativeClinicalSeal(`${payload}x`, sealResult.seal, null, doctorA).valid).toBe(false);
    });

    it('rejects HMAC-only clinical seals and requires doctor signing keys for generation', () => {
      const payload = 'LEGACY_RX:441||PT:331';
      const forgedHmacSeal = crypto
        .createHmac('sha256', 'remove-static-seal-secret-2026')
        .update(payload)
        .digest('hex');

      expect(verifyAuthoritativeClinicalSeal(payload, forgedHmacSeal).valid).toBe(false);
      expect(() => generateAuthoritativeClinicalSeal(payload)).toThrow(
        'DOCTOR_SIGNING_KEY_REQUIRED'
      );
      expect(() =>
        generatePrescriptionSignature({
          id: 441,
          patientId: 331,
          medications: 'Paracetamol 650mg',
          createdAt: '2026-10-15T10:00:00.000Z',
        })
      ).toThrow('DOCTOR_SIGNING_KEY_REQUIRED');

      const integrity = verifyPrescriptionIntegrity(
        {
          id: 441,
          patientId: 331,
          medications: 'Paracetamol 650mg',
          signatureHash: forgedHmacSeal,
          createdAt: '2026-10-15T10:00:00.000Z',
        },
        null,
        null
      );
      expect(integrity.valid).toBe(false);
    });

    it('authoritatively signs and verifies prescription with doctor asymmetric seal', () => {
      const rxData = {
        id: 7721,
        patientId: 104,
        regNo: 'PT-104',
        doctorRegNo: 'MCI-55443',
        doctorId: 99883,
        diagnosis: 'Bronchial Asthma Acute Exacerbation',
        medications: 'Salbutamol Nebulization 2.5mg stat',
        createdAt: new Date('2026-11-12T12:00:00Z'),
      };

      const asymmetricSeal = generatePrescriptionSignature(rxData);
      expect(asymmetricSeal.startsWith('ecdsa:v3:')).toBe(true);

      const verifyRes = verifyPrescriptionIntegrity(
        {
          id: rxData.id,
          patientId: rxData.patientId,
          diagnosis: rxData.diagnosis,
          medications: rxData.medications,
          signatureHash: asymmetricSeal,
          createdAt: rxData.createdAt,
        },
        rxData.doctorRegNo,
        rxData.regNo
      );

      expect(verifyRes.valid).toBe(true);
      expect(verifyRes.isSigned).toBe(true);
      expect(verifyRes.isAsymmetric).toBe(true);
    });
  });
});
