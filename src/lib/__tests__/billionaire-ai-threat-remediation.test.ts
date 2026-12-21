import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sqlite } from '@/db';
import { selfCheckinAction } from '@/app/checkin/actions';
import { ingestDeviceTelemetryAction } from '@/app/ipd/device-actions';
import { applyReplicationSnapshot } from '@/lib/lan-mirroring';
import { checkBackupDownloadRateLimit, recordBackupDownloadAttempt } from '@/lib/rate-limiter';
import { validateWhatsAppPhoneNumberId } from '@/app/actions/whatsapp-cloud-actions';
import { validateMeshEndpointUrlAction } from '@/app/actions/mesh-actions';

describe('Billionaire Syndicate & AI Agent Threat Remediation Suite', () => {
  const testPatientId = 9888;
  const testPhone = '9123456789';

  beforeAll(() => {
    try {
      sqlite.prepare("DELETE FROM rate_limits WHERE key LIKE 'backup_export_%'").run();
      sqlite.prepare("DELETE FROM rate_limits WHERE key = '__global_kiosk_lookup__'").run();
      sqlite
        .prepare(`
          INSERT OR REPLACE INTO patients (id, name, age, gender, phone, reg_no)
          VALUES (?, 'Confidential VIP Patient', 50, 'Female', ?, '20261011-VIP-01')
        `)
        .run(testPatientId, testPhone);
    } catch {}
  });

  afterAll(() => {
    try {
      sqlite.prepare('DELETE FROM patients WHERE id = ?').run(testPatientId);
      sqlite.prepare("DELETE FROM rate_limits WHERE key LIKE 'backup_export_%'").run();
      sqlite.prepare("DELETE FROM rate_limits WHERE key = '__global_kiosk_lookup__'").run();
    } catch {}
  });

  describe('Tier 1: Kiosk IDOR Unmasked Demographic Harvesting (VULN-T1-01 / CWE-284 / CWE-359)', () => {
    it('rejects returning patient checkin when provided phone does not match registered patient', async () => {
      const result = await selfCheckinAction({
        patientId: testPatientId,
        phone: '9999999999', // Mismatched phone attacker guess
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('Verification failed');
      expect(result.patientName).toBeUndefined();
    });

    it('allows returning patient checkin when provided phone matches registered patient', async () => {
      const result = await selfCheckinAction({
        patientId: testPatientId,
        phone: testPhone, // Correct registered phone
      });

      expect(result.success).toBe(true);
      expect(result.patientName).toBe('Confidential VIP Patient');
      expect(result.tokenNo).toBeDefined();
    });
  });

  describe('Tier 1: ICU Medical Device ID Enumeration Oracle (VULN-T1-02 / CWE-209 / CWE-203)', () => {
    it('returns uniform Unauthorized error for both existing and non-existing devices without credentials', async () => {
      // Existing device without auth
      await expect(
        ingestDeviceTelemetryAction({
          deviceId: 'DEV-ICU-MON-01',
          heartRate: 80,
          spo2: 98,
        })
      ).rejects.toThrow('Unauthorized: Valid clinical session or device pre-shared secret required.');

      // Non-existing random device without auth
      await expect(
        ingestDeviceTelemetryAction({
          deviceId: 'DEV-NON-EXISTENT-XYZ',
          heartRate: 80,
          spo2: 98,
        })
      ).rejects.toThrow('Unauthorized: Valid clinical session or device pre-shared secret required.');
    });
  });

  describe('Tier 2: Cluster Replication HMAC Length Mismatch DoS (VULN-T2-02 / CWE-754)', () => {
    it('gracefully handles truncated or malformed HMAC signatures without throwing RangeError', async () => {
      const buffer = Buffer.from('test-sqlite-snapshot-bytes');
      const clusterSecret = 'secure-fips-cluster-secret-32-bytes!';
      const truncatedSig = 'abc123'; // Invalid 6-char length

      await expect(
        applyReplicationSnapshot(buffer, truncatedSig, clusterSecret, '127.0.0.1')
      ).rejects.toThrow('HMAC signature verification failed');
    });
  });

  describe('Tier 2: Heavy I/O Backup Export Rate Limiting (VULN-T2-03 / CWE-400)', () => {
    it('throttles excessive rapid database export requests to prevent system I/O exhaustion', () => {
      const key = 'test_backup_admin_ip_1';

      // First 3 requests are allowed within window
      expect(checkBackupDownloadRateLimit(key).allowed).toBe(true);
      recordBackupDownloadAttempt(key);

      expect(checkBackupDownloadRateLimit(key).allowed).toBe(true);
      recordBackupDownloadAttempt(key);

      expect(checkBackupDownloadRateLimit(key).allowed).toBe(true);
      recordBackupDownloadAttempt(key);

      // 4th request must be throttled
      const throttled = checkBackupDownloadRateLimit(key);
      expect(throttled.allowed).toBe(false);
      expect(throttled.retryAfterSeconds).toBeGreaterThan(0);
    });
  });

  describe('Tier 3: SSRF Loopback Filtering in Mesh Replication (VULN-T3-01 / CWE-918)', () => {
    it('blocks loopback endpoints from being registered as remote mesh nodes', async () => {
      const loopback1 = await validateMeshEndpointUrlAction('http://127.0.0.1:3000/api/mesh');
      expect(loopback1.valid).toBe(false);
      expect(loopback1.error).toContain('prohibited loopback');

      const loopback2 = await validateMeshEndpointUrlAction('http://localhost:3000/api/mesh');
      expect(loopback2.valid).toBe(false);
      expect(loopback2.error).toContain('prohibited loopback');

      const loopback3 = await validateMeshEndpointUrlAction('http://127.0.0.2:8080');
      expect(loopback3.valid).toBe(false);
      expect(loopback3.error).toContain('prohibited loopback');

      // Valid remote LAN node is permitted
      const validLan = await validateMeshEndpointUrlAction('http://192.168.1.150:3000/api/mesh');
      expect(validLan.valid).toBe(true);
    });
  });

  describe('Tier 3: WhatsApp Cloud Messaging Parameter Traversal (VULN-T3-03 / CWE-20)', () => {
    it('rejects path traversal or malformed phone IDs before attempting Graph API calls', async () => {
      expect(await validateWhatsAppPhoneNumberId('../traversal/messages')).toBe(false);
      expect(await validateWhatsAppPhoneNumberId('invalid-alpha-id')).toBe(false);
      expect(await validateWhatsAppPhoneNumberId('')).toBe(false);
      expect(await validateWhatsAppPhoneNumberId('109283746501928')).toBe(true);
    });
  });
});
