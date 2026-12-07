import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const server = fs.readFileSync(path.join(process.cwd(), 'server.js'), 'utf8');

describe('persisted gateway secret', () => {
  it('loads or creates a 0600 secret file instead of regenerating per process', () => {
    expect(server).toContain('MEDSCRIPT_GATEWAY_SECRET_PATH');
    expect(server).toContain('fs.readFileSync(gatewaySecretPath');
    expect(server).toContain("mode: 0o600");
    expect(server).not.toContain('process.env.INTERNAL_GATEWAY_SECRET = crypto.randomBytes(32).toString(\'hex\');\n}\nconst GATEWAY_INTERNAL_SECRET');
  });
});
