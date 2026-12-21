import fs from 'fs';
import path from 'path';
import { describe, expect, it, vi } from 'vitest';
import { verifyAbhaWithGateway } from '@/lib/abdm/abdm-client';

describe('ABDM production verification', () => {
  it('never returns provisional offline verification in production by default', async () => {
    try {
      vi.stubEnv('NODE_ENV', 'production');
      delete process.env.ABDM_OFFLINE_MODE;
      const result = await verifyAbhaWithGateway('12345678901234');
      expect(result.status).toBe('UNVERIFIED');
      expect(result.provisional).toBe(false);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('keeps explicit standalone offline mode available', () => {
    const source = fs.readFileSync(path.join(process.cwd(), 'src/lib/abdm/abdm-client.ts'), 'utf8');
    expect(source).toContain("ABDM_OFFLINE_MODE !== 'true'");
  });
});
