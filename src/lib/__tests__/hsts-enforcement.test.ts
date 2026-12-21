import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const server = fs.readFileSync(path.join(process.cwd(), 'server.js'), 'utf8');

describe('production HSTS enforcement', () => {
  it('applies strict HSTS on every production host including loopback', () => {
    expect(server).toContain(
      "if (process.env.NODE_ENV === 'production' || process.env.ENABLE_HSTS === 'true')"
    );
    expect(server).toContain("max-age=31536000; includeSubDomains");
    expect(server).not.toContain("NODE_ENV === 'production' && !isLoopbackReq");
  });
});
